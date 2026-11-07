import { NextRequest } from "next/server";
import { ApiError } from "@/lib/api-error";

export type Role = "ADMIN" | "SELLER" | "STOCK";

export function getAuthUser(request: NextRequest) {
  const id = request.headers.get("x-user-id");
  const role = request.headers.get("x-user-role") as Role | null;
  if (!id || !role) throw new ApiError(401, "Não autenticado");
  return { id, role };
}

export function requireRole(request: NextRequest, ...roles: Role[]) {
  const user = getAuthUser(request);
  if (!roles.includes(user.role)) {
    throw new ApiError(403, "Você não tem permissão para esta ação");
  }
  return user;
}
