export const roles = ["Doctor", "Receptionist", "Pharmacist"] as const;
export type Role = (typeof roles)[number];
export function allowed(role: Role, path: string) {
  const root = path.replace(/\/$/, "");
  if (role === "Doctor") return true;
  if (role === "Receptionist")
    return ["/admin/appointments", "/admin/queue"].includes(root);
  return (
    role === "Pharmacist" &&
    /^\/admin\/(pharmacy|inventory|purchases|suppliers)(\/|$)/.test(root)
  );
}

export const roleKey = "aastha_demo_role";
export function currentRole(): Role {
  try {
    return (
      roles.find((r) => r === window.sessionStorage.getItem(roleKey)) ??
      "Doctor"
    );
  } catch {
    return "Doctor";
  }
}
