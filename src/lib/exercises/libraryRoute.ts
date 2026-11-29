import { UserRole } from "@/lib/types";
import { MEMBER_LIBRARY_HREF } from "@/lib/member/shellV2";

/**
 * Each role's own Library page. Someone who opens another role's Library link
 * is sent to theirs instead of to a bare dashboard. Admin accounts have none.
 */
export function libraryHrefFor(role: UserRole | string | null | undefined): string | null {
  switch (role) {
    case UserRole.USER:
      return MEMBER_LIBRARY_HREF;
    case UserRole.TRAINER:
      return "/dashboard/trainer/library";
    case UserRole.DIETITIAN:
      return "/dashboard/dietitian/library";
    case UserRole.GYM_OWNER:
      return "/dashboard/gym-owner/library";
    default:
      return null;
  }
}
