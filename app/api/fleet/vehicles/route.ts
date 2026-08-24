import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Any signed-in employee can register a vehicle -- same self-service
// spirit as Documents/Articles, no separate approval step.
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const vehicles = await prisma.vehicle.findMany({
    orderBy: { regNumber: "asc" },
    include: { assignedDriver: true, createdBy: true },
  });
  return NextResponse.json(vehicles);
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const userId = (session.user as any).id as string;
  const body = await req.json();

  const regNumber = (body.regNumber ?? "").trim().toUpperCase();
  const make = (body.make ?? "").trim();
  const model = (body.model ?? "").trim();
  if (!regNumber || !make || !model) {
    return NextResponse.json({ error: "Registration number, make, and model are required" }, { status: 400 });
  }

  const existing = await prisma.vehicle.findUnique({ where: { regNumber } });
  if (existing) {
    return NextResponse.json({ error: "A vehicle with that registration number already exists" }, { status: 409 });
  }

  const vehicle = await prisma.vehicle.create({
    data: {
      regNumber,
      make,
      model,
      year: body.year ? Number(body.year) : null,
      type: body.type || null,
      capacityTons: body.capacityTons ? Number(body.capacityTons) : null,
      status: ["active", "maintenance", "inactive"].includes(body.status) ? body.status : "active",
      odometer: body.odometer ? Number(body.odometer) : 0,
      nextServiceOdometer: body.nextServiceOdometer ? Number(body.nextServiceOdometer) : null,
      assignedDriverId: body.assignedDriverId || null,
      notes: body.notes || null,
      createdById: userId,
    },
    include: { assignedDriver: true },
  });

  return NextResponse.json(vehicle, { status: 201 });
}
