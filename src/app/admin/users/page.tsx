"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, Loader2, Mail, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AdminPageHeader } from "@/components/layout/admin-page-header";
import { AdminPagination } from "@/components/shared/admin-pagination";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PasswordInput } from "@/components/shared/password-input";
import { formatDate } from "@/lib/utils";

interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: string;
  adminTier: string | null;
  status: string;
  joinedAt: string;
}

const PAGE_SIZE = 10;

export default function AdminUsersPage() {
  const searchParams = useSearchParams();
  const [search, setSearch] = useState(() => searchParams.get("search") ?? "");
  const [roleFilter, setRoleFilter] = useState("all");
  const [page, setPage] = useState(0);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [userToDelete, setUserToDelete] = useState<AdminUser | null>(null);
  const [deleteReason, setDeleteReason] = useState("");
  const router = useRouter();

  useEffect(() => {
    const q = searchParams.get("search");
    if (q != null) {
      setSearch(q);
      setPage(0);
    }
  }, [searchParams]);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [newRole, setNewRole] = useState<"STUDENT" | "TUTOR" | "ADMIN">("STUDENT");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        search,
        role: roleFilter === "subadmin" ? "admin" : roleFilter,
        page: String(page),
        limit: String(PAGE_SIZE),
      });
      if (roleFilter === "subadmin") {
        params.set("adminTier", "subadmin");
      }
      const res = await fetch(`/api/admin/users?${params}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to load");
      setUsers(json.users ?? []);
      setTotalPages(Math.max(1, json.totalPages ?? 1));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not load users");
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter, page]);

  useEffect(() => {
    load();
  }, [load]);

  const createUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName,
          lastName,
          email,
          password,
          role: newRole,
          ...(newRole === "ADMIN" ? { adminTier: "SUBADMIN" } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Could not create user");
      toast.success(
        newRole === "ADMIN" ? "Sub-admin created" : "User created"
      );
      setCreateOpen(false);
      setFirstName("");
      setLastName("");
      setEmail("");
      setPassword("");
      setNewRole("STUDENT");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create user");
    } finally {
      setCreating(false);
    }
  };

  const requestDelete = (user: AdminUser) => {
    if (user.role === "superadmin") {
      toast.error("Super admin accounts cannot be deleted");
      return;
    }
    setDeleteReason("");
    setUserToDelete(user);
  };

  const confirmDelete = async () => {
    const user = userToDelete;
    if (!user) return;

    setDeletingId(user.id);
    try {
      // Same reviewed deletion as a user's own request: next page picks what to delete.
      const res = await fetch("/api/admin/account-deletions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id, reason: deleteReason.trim() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Could not delete");
      setUserToDelete(null);
      router.push(`/admin/account-deletions?open=${encodeURIComponent(json.requestId)}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete user");
    } finally {
      setDeletingId(null);
    }
  };

  const roleBadge = (role: string) => {
    if (role === "superadmin") return "Super Admin";
    if (role === "subadmin") return "Sub Admin";
    return role.charAt(0).toUpperCase() + role.slice(1);
  };

  return (
    <>
      <AdminPageHeader
        title="User manager"
        description="Create sub-admins, students, and tutors — and manage platform accounts."
        actions={
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button className="admin-gradient-btn rounded-xl">
                <Plus className="mr-2 h-4 w-4" />
                Create user
              </Button>
            </DialogTrigger>
            <DialogContent className="rounded-2xl">
              <DialogHeader>
                <DialogTitle>Create user</DialogTitle>
              </DialogHeader>
              <form onSubmit={createUser} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label>First name</Label>
                    <Input
                      className="admin-input"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <Label>Last name</Label>
                    <Input
                      className="admin-input"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <div>
                  <Label>Email</Label>
                  <Input
                    type="email"
                    className="admin-input"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <Label>Password</Label>
                  <PasswordInput
                    className="admin-input"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={8}
                  />
                </div>
                <div>
                  <Label>Role</Label>
                  <Select
                    value={newRole}
                    onValueChange={(v) =>
                      setNewRole(v as "STUDENT" | "TUTOR" | "ADMIN")
                    }
                  >
                    <SelectTrigger className="admin-input mt-1.5">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="STUDENT">Student</SelectItem>
                      <SelectItem value="TUTOR">Tutor</SelectItem>
                      <SelectItem value="ADMIN">Sub-admin (tutor review only)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button type="submit" className="admin-gradient-btn w-full rounded-xl" disabled={creating}>
                  {creating ? "Creating…" : "Create user"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      <div className="admin-filter-bar">
        <Input
          placeholder="Search users..."
          className="admin-search max-w-xs"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
        />
        <Select
          value={roleFilter}
          onValueChange={(v) => {
            setRoleFilter(v);
            setPage(0);
          }}
        >
          <SelectTrigger className="admin-filter-select">
            <SelectValue placeholder="Role" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All roles</SelectItem>
            <SelectItem value="student">Students</SelectItem>
            <SelectItem value="tutor">Tutors</SelectItem>
            <SelectItem value="subadmin">Sub-admins</SelectItem>
            <SelectItem value="admin">All admins</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Loading users…</p>
      ) : users.length === 0 ? (
        <div className="admin-empty">No users found.</div>
      ) : (
        <div className="admin-table-wrap">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead className="w-[80px]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((u) => (
                <TableRow key={u.id} className="border-slate-50">
                  <TableCell className="font-semibold text-slate-900">{u.name}</TableCell>
                  <TableCell>{u.email}</TableCell>
                  <TableCell>
                    <span className="admin-tag admin-tag-violet">{roleBadge(u.role)}</span>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        u.status === "active"
                          ? "success"
                          : u.status === "pending"
                            ? "warning"
                            : "destructive"
                      }
                    >
                      {u.status}
                    </Badge>
                  </TableCell>
                  <TableCell>{formatDate(u.joinedAt)}</TableCell>
                  <TableCell>
                    {u.role !== "superadmin" && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="rounded-lg"
                        disabled={deletingId === u.id}
                        onClick={() => requestDelete(u)}
                        aria-label={`Delete ${u.name}`}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {!loading && users.length > 0 && (
        <AdminPagination
          page={page}
          totalPages={totalPages}
          onPageChange={setPage}
        />
      )}

      <Dialog
        open={userToDelete != null}
        onOpenChange={(open) => {
          if (!open && !deletingId) setUserToDelete(null);
        }}
      >
        <DialogContent
          className="max-w-md gap-0 overflow-hidden border-red-200 p-0"
          onPointerDownOutside={(event) => {
            if (deletingId) event.preventDefault();
          }}
        >
          <div className="bg-gradient-to-b from-red-50 to-white px-6 pb-2 pt-6">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-100 text-red-600">
              <Trash2 className="h-7 w-7" />
            </div>
            <DialogHeader className="space-y-2 text-center sm:text-center">
              <DialogTitle className="text-xl">Delete this user?</DialogTitle>
              <DialogDescription asChild>
                <div className="space-y-3 text-sm text-slate-600">
                  <p>Their personal details and sign-in will be removed. Next you choose whether anything else goes; lessons, files and recordings stay unless you tick them.</p>
                  {userToDelete && (
                    <div className="rounded-xl border border-red-100 bg-white p-3 text-left">
                      <div className="flex items-start gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-semibold text-slate-700">
                          {userToDelete.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900">
                            {userToDelete.name}
                          </p>
                          <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-slate-500">
                            <Mail className="h-3.5 w-3.5 shrink-0" />
                            {userToDelete.email}
                          </p>
                          <p className="mt-2">
                            <span className="admin-tag admin-tag-violet">
                              {roleBadge(userToDelete.role)}
                            </span>
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                  <div className="text-left">
                    <Label htmlFor="admin-delete-reason" className="text-slate-800">
                      Reason (required, kept on record)
                    </Label>
                    <Textarea
                      id="admin-delete-reason"
                      className="mt-1.5"
                      value={deleteReason}
                      maxLength={2000}
                      onChange={(event) => setDeleteReason(event.target.value)}
                      placeholder="For example: asked by the parent on the phone."
                    />
                  </div>
                  <p className="flex items-center justify-center gap-1.5 text-xs font-medium text-red-600">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    This cannot be undone
                  </p>
                </div>
              </DialogDescription>
            </DialogHeader>
          </div>
          <div className="flex flex-col-reverse gap-2 border-t bg-slate-50/80 px-6 py-4 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              className="rounded-xl"
              disabled={deletingId != null}
              onClick={() => setUserToDelete(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="rounded-xl"
              disabled={deletingId != null || deleteReason.trim().length < 15}
              onClick={() => void confirmDelete()}
            >
              {deletingId ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="mr-2 h-4 w-4" />
              )}
              Next: choose what to delete
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
