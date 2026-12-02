import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { parseUtcDayRange } from "@/lib/slots";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session || (!session.clinicId && session.role !== "admin")) {
      return NextResponse.json(
        { success: false, error: "Unauthorized", bookedTimes: [], serverNowMs: Date.now() },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const doctorId = Number(searchParams.get("doctorId"));
    const dateStr = searchParams.get("date") || "";

    if (!doctorId || Number.isNaN(doctorId)) {
      return NextResponse.json({ success: false, bookedTimes: [], serverNowMs: Date.now() }, { status: 400 });
    }

    const range = parseUtcDayRange(dateStr);
    if (!range) {
      return NextResponse.json({ success: false, bookedTimes: [], serverNowMs: Date.now() }, { status: 400 });
    }

    if (session.role !== "admin") {
      const doctor = await prisma.doctor.findUnique({
        where: { id: doctorId },
        select: { clinic_id: true },
      });
      if (!doctor || doctor.clinic_id !== session.clinicId) {
        return NextResponse.json(
          { success: false, error: "Forbidden", bookedTimes: [], serverNowMs: Date.now() },
          { status: 403 }
        );
      }
    }

    const bookedAppts = await prisma.appointment.findMany({
      where: {
        doctor_id: doctorId,
        ...(session.clinicId ? { clinic_id: session.clinicId } : {}),
        appointment_date: { gte: range.startOfDay, lte: range.endOfDay },
        status: { not: "cancelled" },
      },
      select: { appointment_time: true },
    });

    const bookedTimes = bookedAppts.map((a) => a.appointment_time);

    return NextResponse.json(
      {
        success: true,
        bookedTimes,
        serverNowMs: Date.now(),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("GET /api/appointments/slots error:", err);
    return NextResponse.json({ success: false, bookedTimes: [], serverNowMs: Date.now() }, { status: 500 });
  }
}
