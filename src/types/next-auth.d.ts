import type { DefaultSession } from "next-auth";
import type { AdminTier, Role } from "@/generated/prisma";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: Role;
      adminTier?: AdminTier;
    } & DefaultSession["user"];
  }

  interface User {
    role: Role;
    adminTier?: AdminTier | null;
    needsEmailCode?: boolean;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    role: Role;
    adminTier?: AdminTier;
    /** A new account that has not typed its email code yet. */
    needsEmailCode?: boolean;
  }
}
