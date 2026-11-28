import {
  AdminDepartments,
  type SerializedDepartment,
} from "@/components/dashboard/admin/admin-department-management";
import { requirePageRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

export default async function AdminDepartmentsPage() {
  await requirePageRole("ADMIN");

  const [
    totalGrievances,
    departments,
    activeCount,
    inactiveCount,
    deptHeads,
    activeDeptGrievances,
  ] = await Promise.all([
    prisma.grievances.count(),
    prisma.departments.findMany({
      select: {
        department_id: true,
        department_name: true,
        description: true,
        status: true,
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
            grievance_departments: true,
            users: {
              where: {
                status: "ACTIVE",
                roles: { role_name: "STAFF" },
              },
            },
          },
        },
      },
      orderBy: { department_name: "asc" },
    }),
    prisma.departments.count({ where: { status: "ACTIVE" } }),
    prisma.departments.count({ where: { status: "INACTIVE" } }),
    prisma.users.findMany({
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
      orderBy: { first_name: "asc" },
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

  const serializedDepartments: SerializedDepartment[] = departments.map((d) => {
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
      head_name: head
        ? `${head.first_name} ${head.last_name || ""}`.trim()
        : null,
      head_email: head?.email || null,
    };
  });

  const serializedHeads = deptHeads.map((h) => ({
    user_id: h.user_id.toString(),
    first_name: h.first_name,
    last_name: h.last_name || "",
    email: h.email,
  }));

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <AdminDepartments
        initialDepartments={serializedDepartments}
        departmentHeads={serializedHeads}
        totalGrievances={totalGrievances}
        stats={{
          total: departments.length,
          active: activeCount,
          inactive: inactiveCount,
          totalGrievances,
        }}
      />
    </div>
  );
}
