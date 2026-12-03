import apiClient from "@/api/client";

/** Hard-deletes a UserGroup (roles have no soft-delete / isDeleted field). */
export async function deleteGroup(id: string): Promise<void> {
	await apiClient.delete({
		url: `/user-groups/${id}`,
	});
}
