import { NextResponse } from "next/server";
import { z } from "zod";
import { buildBlueprint, type AssetKind } from "@/lib/prompt";

const bodySchema = z.object({
  command: z.string().min(3, "Command must be at least 3 characters long."),
  mode: z.enum(["image", "video"]).default("image"),
});

export async function POST(request: Request) {
  try {
    const json = await request.json();
    const { command, mode } = bodySchema.parse(json);

    const kind: AssetKind = mode;
    const blueprint = buildBlueprint(command, kind);

    return NextResponse.json({
      ok: true,
      blueprint,
    });
  } catch (error) {
    console.error(error);
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          ok: false,
          message: "Validation error",
          issues: error.issues,
        },
        { status: 422 },
      );
    }

    return NextResponse.json(
      {
        ok: false,
        message: error instanceof Error ? error.message : "Unexpected error",
      },
      { status: 500 },
    );
  }
}
