import { NextResponse } from "next/server";
import { authorizeApi } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const auth = await authorizeApi({ role: "ADMIN" });
  if ("error" in auth) return auth.error;

  try {
    const [departments, activeDeptGrievances] = await Promise.all([
      prisma.departments.findMany({
        orderBy: { department_name: "asc" },
        include: {
          users: {
            where: {
              status: "ACTIVE",
              roles: { role_name: { in: ["DEPARTMENT_HEAD", "ADMIN"] } },
            },
            select: {
              user_id: true,
              first_name: true,
              last_name: true,
              email: true,
            },
            take: 1,
          },
          _count: {
            select: {
              users: {
                where: {
                  status: "ACTIVE",
                  roles: { role_name: "STAFF" },
                },
              },
              grievance_departments: true,
            },
          },
        },
      }),
      prisma.grievance_departments.groupBy({
        by: ["department_id"],
        where: {
          status: { notIn: ["COMPLETED"] },
          grievances: {
            status: { notIn: ["CLOSED", "RESOLVED"] },
          },
        },
        _count: { _all: true },
      }),
    ]);

    const activeCountMap = new Map<string, number>();
    for (const ag of activeDeptGrievances) {
      activeCountMap.set(ag.department_id.toString(), ag._count._all);
    }

    const serialized = departments.map((d) => {
      const head = d.users?.[0];
      return {
        department_id: d.department_id.toString(),
        department_name: d.department_name,
        description: d.description,
        status: d.status,
        user_count: d._count.users,
        grievance_count: d._count.grievance_departments,
        active_grievance_count:
          activeCountMap.get(d.department_id.toString()) || 0,
        created_at: d.created_at.toISOString(),
        head_name: head
          ? `${head.first_name} ${head.last_name || ""}`.trim()
          : null,
        head_email: head?.email || null,
      };
    });

    return NextResponse.json({ success: true, departments: serialized });
  } catch (error) {
    console.error("Failed to fetch departments:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Internal server error fetching departments.",
      },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const auth = await authorizeApi({ role: "ADMIN" });
  if ("error" in auth) return auth.error;
  const { user } = auth;

  try {
    const body = await request.json();
    const {
      department_name,
      description,
      status,
      department_code,
      contact_email,
      head_user_id,
    } = body;

    if (!department_name?.trim()) {
      return NextResponse.json(
        { success: false, message: "Department name is required." },
        { status: 400 },
      );
    }

    if (!description?.trim() || description.trim().length < 15) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Department description is mandatory (minimum 15 characters).",
        },
        { status: 400 },
      );
    }

    const trimmedName = department_name.trim();

    // Check duplicate
    const existing = await prisma.departments.findFirst({
      where: { department_name: { equals: trimmedName, mode: "insensitive" } },
    });

    if (existing) {
      return NextResponse.json(
        {
          success: false,
          message: `Department "${trimmedName}" already exists.`,
        },
        { status: 409 },
      );
    }

    const departmentStatus = status === "INACTIVE" ? "INACTIVE" : "ACTIVE";

    // Format full description with code and contact email if provided
    let fullDescription = description.trim();
    const code = department_code?.trim().toUpperCase();
    const email = contact_email?.trim();

    if (code && !fullDescription.startsWith(`[${code}]`)) {
      fullDescription = `[${code}] ${fullDescription}`;
    }
    if (email && !fullDescription.includes(email)) {
      fullDescription = `${fullDescription} (Contact: ${email})`;
    }
    if (fullDescription.length > 255) {
      fullDescription = `${fullDescription.substring(0, 252)}...`;
    }

    const { department, headUser } = await prisma.$transaction(async (tx) => {
      const created = await tx.departments.create({
        data: {
          department_name: trimmedName,
          description: fullDescription,
          status: departmentStatus,
        },
      });

      let assignedUser: {
        first_name: string;
        last_name: string | null;
        email: string;
      } | null = null;

      if (head_user_id) {
        try {
          assignedUser = await tx.users.update({
            where: { user_id: BigInt(head_user_id) },
            data: { department_id: created.department_id },
            select: {
              first_name: true,
              last_name: true,
              email: true,
            },
          });
        } catch (err) {
          console.error("Failed to assign department head:", err);
        }
      }

      await tx.audit_logs.create({
        data: {
          user_id: user.user_id,
          action: "CREATE_DEPARTMENT",
          entity_type: "DEPARTMENT",
          entity_id: created.department_id,
          new_value: {
            department_name: created.department_name,
            description: created.description,
            head_user_id: head_user_id || null,
            status: created.status,
          },
        },
      });

      return { department: created, headUser: assignedUser };
    });

    const headName = headUser
      ? `${headUser.first_name} ${headUser.last_name || ""}`.trim()
      : null;
    const headEmail = headUser?.email || null;

    return NextResponse.json({
      success: true,
      message: `Department "${department.department_name}" created successfully.`,
      department: {
        department_id: department.department_id.toString(),
        department_name: department.department_name,
        description: department.description,
        status: department.status,
        user_count: headUser ? 1 : 0,
        grievance_count: 0,
        head_name: headName,
        head_email: headEmail,
      },
    });
  } catch (error) {
    console.error("Failed to create department:", error);
    return NextResponse.json(
      { success: false, message: "Internal server error creating department." },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  const auth = await authorizeApi({ role: "ADMIN" });
  if ("error" in auth) return auth.error;
  const { user } = auth;

  try {
    const body = await request.json();
    const { department_id, department_name, description, status } = body;

    if (!department_id) {
      return NextResponse.json(
        { success: false, message: "Department ID is required." },
        { status: 400 },
      );
    }

    let deptId: bigint;
    try {
      deptId = BigInt(department_id);
    } catch {
      return NextResponse.json(
        { success: false, message: "Invalid department ID." },
        { status: 400 },
      );
    }

    const existing = await prisma.departments.findUnique({
      where: { department_id: deptId },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, message: "Department not found." },
        { status: 404 },
      );
    }

    const updateData: Record<string, unknown> = {};

    if (status !== undefined) {
      const upperStatus = status.trim().toUpperCase();
      if (!["ACTIVE", "INACTIVE"].includes(upperStatus)) {
        return NextResponse.json(
          { success: false, message: "Status must be ACTIVE or INACTIVE." },
          { status: 400 },
        );
      }
      updateData.status = upperStatus;
    }

    if (department_name !== undefined) {
      const trimmedName = department_name.trim();
      if (!trimmedName) {
        return NextResponse.json(
          { success: false, message: "Department name cannot be empty." },
          { status: 400 },
        );
      }
      if (
        trimmedName.toLowerCase() !== existing.department_name.toLowerCase()
      ) {
        const duplicate = await prisma.departments.findFirst({
          where: {
            department_name: { equals: trimmedName, mode: "insensitive" },
            department_id: { not: deptId },
          },
        });
        if (duplicate) {
          return NextResponse.json(
            {
              success: false,
              message: `Department "${trimmedName}" already exists.`,
            },
            { status: 409 },
          );
        }
      }
      updateData.department_name = trimmedName;
    }

    if (description !== undefined) {
      updateData.description = description?.trim() || null;
    }

    updateData.updated_at = new Date();

    const updated = await prisma.$transaction(async (tx) => {
      const dept = await tx.departments.update({
        where: { department_id: deptId },
        data: updateData,
        include: {
          _count: {
            select: { users: true, grievance_departments: true },
          },
        },
      });

      const action =
        status && status !== existing.status
          ? status === "ACTIVE"
            ? "ACTIVATE_DEPARTMENT"
            : "DEACTIVATE_DEPARTMENT"
          : "UPDATE_DEPARTMENT";

      await tx.audit_logs.create({
        data: {
          user_id: user.user_id,
          action,
          entity_type: "DEPARTMENT",
          entity_id: dept.department_id,
          old_value: {
            department_name: existing.department_name,
            description: existing.description,
            status: existing.status,
          },
          new_value: {
            department_name: dept.department_name,
            description: dept.description,
            status: dept.status,
          },
        },
      });

      return dept;
    });

    return NextResponse.json({
      success: true,
      message: `Department "${updated.department_name}" updated successfully.`,
      department: {
        department_id: updated.department_id.toString(),
        department_name: updated.department_name,
        description: updated.description,
        status: updated.status,
        user_count: updated._count.users,
        grievance_count: updated._count.grievance_departments,
      },
    });
  } catch (error) {
    console.error("Failed to update department:", error);
    return NextResponse.json(
      { success: false, message: "Internal server error updating department." },
      { status: 500 },
    );
  }
}
