import type { Role } from "@/context/AuthContext";

export function dashboardFor(role: Role | undefined): string {
  switch (role) {
    case "rider":
      return "/rider";
    case "restaurant":
      return "/restaurant";
    case "admin":
      return "/admin";
    default:
      return "/customer";
  }
}
