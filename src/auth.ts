import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { authConfig } from "@/auth.config";
import { isAccountGone } from "@/lib/account-gone";
import { requireAuthSecret } from "@/lib/auth-env";
import { sendLoginNoticeEmail } from "@/lib/email/welcome";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

// Credentials + JWT: do not use PrismaAdapter (incompatible with credentials flow).
export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  secret: requireAuthSecret(),
  callbacks: {
    ...authConfig.callbacks,
    async jwt(params) {
      const token = await authConfig.callbacks.jwt(params);
      // A deleted account is signed out everywhere (see lib/account-gone).
      if (!params.user && typeof token.id === "string" && (await isAccountGone(token.id))) {
        return null;
      }
      // After the email code is typed (or its link opened), the page asks for a
      // session update. Clear the flag only when the database agrees.
      if (params.trigger === "update" && token.needsEmailCode && typeof token.id === "string") {
        const row = await prisma.user.findUnique({
          where: { id: token.id },
          select: { emailVerified: true, emailCodeRequired: true },
        });
        if (row && (row.emailVerified || !row.emailCodeRequired)) token.needsEmailCode = false;
      }
      return token;
    },
  },
  providers: [
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = credentialsSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const { email, password } = parsed.data;
        const user = await prisma.user.findUnique({
          where: { email: email.toLowerCase() },
        });

        if (!user?.passwordHash) return null;

        const valid = await verifyPassword(password, user.passwordHash);
        if (!valid) return null;

        let adminTier = user.adminTier;
        if (user.role === "ADMIN" && !adminTier) {
          const adminCount = await prisma.user.count({ where: { role: "ADMIN" } });
          adminTier = adminCount === 1 ? "SUPERADMIN" : "SUBADMIN";
          await prisma.user.update({
            where: { id: user.id },
            data: { adminTier },
          });
        }

        void sendLoginNoticeEmail({
          to: user.email,
          name: user.name ?? user.email,
        }).catch((error) => {
          console.error("Login welcome email failed:", error);
        });

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
          role: user.role,
          adminTier,
          needsEmailCode: user.emailCodeRequired && !user.emailVerified,
        };
      },
    }),
  ],
});
