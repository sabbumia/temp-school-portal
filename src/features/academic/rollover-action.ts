"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { secureAction } from "@/lib/secure-action";
import { executeRollover } from "./rollover-service";
import { PROMOTION_OUTCOMES } from "./rollover-types";

const promotionSchema = z.object({
  sourceSessionId: z.uuid(),
  targetSessionId: z.uuid(),
  decisions: z.array(z.object({ enrollmentId: z.uuid(), outcome: z.enum(PROMOTION_OUTCOMES) })),
});

export const executeRolloverAction = secureAction("academic.rollover", {
  permission: "students.promote",
  rateLimitPerMinute: 3,
  schema: promotionSchema,
  handler: async (input, { tx, audit, user }) => {
    const result = await executeRollover(tx, input.sourceSessionId, input.targetSessionId, input.decisions, user.id);
    await audit({
      action: "rollover.execute", module: "academic", recordType: "rollover",
      summary: `Rollover: ${result.promoted} promoted, ${result.repeated} repeated, ${result.graduated} graduated, ${result.transferred} transferred`,
      newData: result,
    });
    revalidatePath("/admin/rollover");
    revalidatePath("/admin/students");
    return result;
  },
});
