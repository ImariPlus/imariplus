import { Request, Response } from "express";
import { EmployeeRole, PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// GET /api/employees (add ?active=false for the ones who were removed)
// Returns every employee, with their linked physician (pay type/commission info)
// and linked user (name/role) attached, so the frontend can render one unified list.
export const listEmployees = async (req: Request, res: Response) => {
  try {
    const employees = await prisma.employee.findMany({
      where: { active: req.query.active !== "false" },
      include: {
        physician: true,
        user: { select: { id: true, name: true, role: true } },
      },
      orderBy: { name: "asc" },
    });

    res.json(employees);
  } catch (err) {
    console.error("List employees error:", err);
    res.status(500).json({ message: "Failed to fetch employees" });
  }
};

// PUT /api/employees/:id
// physicianId: an id links that clinician, null removes the link, and leaving
// it out keeps the link as it is.
// active: false removes someone who left. Their record stays, so past payrolls
// and advances still add up, and they can be restored.
export const updateEmployee = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, roles, department, physicianId, active } = req.body;

    const employee = await prisma.employee.findUnique({
      where: { id },
      include: { physician: true },
    });
    if (!employee) return res.status(404).json({ message: "Employee not found" });

    if (name !== undefined && (typeof name !== "string" || !name.trim())) {
      return res.status(400).json({ message: "Name is required" });
    }
    if (roles !== undefined && !Object.values(EmployeeRole).includes(roles)) {
      return res.status(400).json({ message: "Invalid role" });
    }
    if (active !== undefined && typeof active !== "boolean") {
      return res.status(400).json({ message: "Active must be true or false" });
    }
    if (physicianId) {
      const physician = await prisma.physician.findUnique({ where: { id: physicianId } });
      if (!physician) return res.status(400).json({ message: "Clinician not found" });
      if (physician.employeeId && physician.employeeId !== id) {
        return res.status(400).json({ message: "That clinician is already linked to another employee" });
      }
    }

    const result = await prisma.$transaction(async (tx) => {
      if (physicianId !== undefined && physicianId !== (employee.physician?.id ?? null)) {
        // Free the old link first: each employee can only have one clinician.
        await tx.physician.updateMany({ where: { employeeId: id }, data: { employeeId: null } });
        if (physicianId) {
          await tx.physician.update({ where: { id: physicianId }, data: { employeeId: id } });
        }
      }
      return tx.employee.update({
        where: { id },
        data: {
          name: name?.trim(),
          roles,
          active,
          department: department === undefined ? undefined : department?.trim() || null,
        },
        include: { physician: true, user: { select: { id: true, name: true, role: true } } },
      });
    });

    res.json(result);
  } catch (err) {
    console.error("Update employee error:", err);
    res.status(500).json({ message: "Failed to update employee" });
  }
};

// POST /api/employees
export const createEmployee = async (req: Request, res: Response) => {
  try {
    const { name, roles, department, userId, physicianId } = req.body;

    if (!name || !roles) {
      return res.status(400).json({ message: "Name and role are required" });
    }

    // If linking to a user, make sure that user isn't already linked to
    // another employee, and isn't an ADMIN (admins are handled separately).
    if (userId) {
      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (!user) return res.status(400).json({ message: "User not found" });
      if (user.role === "ADMIN") {
        return res.status(400).json({ message: "Admin accounts aren't managed through payroll" });
      }
      const existingLink = await prisma.employee.findFirst({ where: { userId } });
      if (existingLink) {
        return res.status(400).json({ message: "That user is already linked to an employee" });
      }
    }

    // If linking to a physician, make sure it isn't already linked elsewhere.
    if (physicianId) {
      const physician = await prisma.physician.findUnique({ where: { id: physicianId } });
      if (!physician) return res.status(400).json({ message: "Physician not found" });
      if (physician.employeeId) {
        return res.status(400).json({ message: "That physician is already linked to an employee" });
      }
    }

    const employee = await prisma.employee.create({
      data: {
        name,
        roles,
        department: department || null,
        userId: userId || null,
      },
      include: { physician: true, user: { select: { id: true, name: true, role: true } } },
    });

    if (physicianId) {
      await prisma.physician.update({
        where: { id: physicianId },
        data: { employeeId: employee.id },
      });
    }

    const result = await prisma.employee.findUnique({
      where: { id: employee.id },
      include: { physician: true, user: { select: { id: true, name: true, role: true } } },
    });

    res.status(201).json(result);
  } catch (err) {
    console.error("Create employee error:", err);
    res.status(500).json({ message: "Failed to create employee" });
  }
};