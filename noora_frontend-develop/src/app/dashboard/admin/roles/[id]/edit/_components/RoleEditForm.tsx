"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";

import { useLoggedInUser } from "@/auth/hooks/useLoggedInUser";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/form/FieldError";
import { Input } from "@/form/Input";
import { Select } from "@/form/select";
import { useRoles } from "@/identity/groups/hooks/useRoles";
import { SYSTEM_ROLE_LABEL, UserGroup } from "@/identity/groups/models/Group";
import { getGroupById } from "@/identity/groups/services/getGroupById";
import { updateGroup } from "@/identity/groups/services/updateGroup";
import {
	SUPER_ADMIN_ROLE,
	canEditRole,
	isSystemLabeledRole,
} from "@/identity/groups/utils/canManageSystemRoles";
import { messages } from "@/messages";
import { Loading } from "@/ui/Loader";
import { getDynamicUrl } from "@/utils/url/getDynamicUrl";

import { RoleLabelsField } from "../../../_components/RoleLabelsField";
import { RolePermissionsField } from "../../../_components/RolePermissionsField";

interface Props {
	id: string;
}

interface FormData {
	name: string;
	title: string;
	parent: string | undefined;
}

export function RoleEditForm({ id }: Props) {
	const router = useRouter();
	const { identity } = useLoggedInUser();

	const { groups: roles } = useRoles();
	const [role, setRole] = useState<UserGroup>();
	const [permissions, setPermissions] = useState<string[]>([]);
	const [labels, setLabels] = useState<string[]>([]);
	const [permissionsReady, setPermissionsReady] = useState(false);
	const [loadError, setLoadError] = useState(false);
	const [loaded, setLoaded] = useState(false);

	const labelSuggestions = useMemo(
		() => (roles ?? []).flatMap((item) => item.labels ?? []),
		[roles],
	);

	const {
		formState,
		handleSubmit,
		register,
		reset,
		setError,
		setValue,
		trigger,
		watch,
	} = useForm<FormData>({
		mode: "onTouched",
	});
	const { errors, isSubmitting, isSubmitSuccessful } = formState;
	const fields = watch();
	const readOnly = loaded && role ? !canEditRole(identity, role) : false;
	const isSuperAdminRole = role?.name === SUPER_ADMIN_ROLE;

	useEffect(() => {
		let active = true;
		setLoaded(false);
		setLoadError(false);
		setPermissionsReady(false);
		(async () => {
			try {
				const next = await getGroupById(id);
				if (!active) return;
				setRole(next);
				reset({
					title: next.title,
					name: next.name,
					parent:
						typeof next.parent === "string" ? next.parent : next.parent?.id,
				});
				setLabels(next.labels ?? []);
				setPermissions(
					(next.permissions ?? []).map((permission) =>
						typeof permission === "string" ? permission : permission.id,
					),
				);
				setLoaded(true);
			} catch {
				if (active) setLoadError(true);
			}
		})();
		return () => {
			active = false;
		};
	}, [id, reset]);

	useEffect(() => {
		register("parent");

		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	if (loadError) return <p role="alert">دریافت اطلاعات نقش انجام نشد.</p>;
	if (!loaded) return <Loading size="sm">در حال دریافت اطلاعات نقش...</Loading>;

	return (
		<>
			<form
				onSubmit={handleSubmit(async (data) => {
					if (readOnly) return;
					try {
						const nextLabels = isSuperAdminRole
							? [...new Set([...labels, SYSTEM_ROLE_LABEL])]
							: labels;
						await updateGroup(id, {
							...data,
							name: isSuperAdminRole ? SUPER_ADMIN_ROLE : data.name,
							parent: data.parent ?? null,
							labels: nextLabels,
							permissions,
						});

						router.push(getDynamicUrl(`/dashboard/admin/roles/${id}`));
					} catch (error: any) {
						setError("root.server", {
							message:
								typeof error?.message === "string"
									? error.message
									: "ویرایش نقش انجام نشد.",
						});
					}
				})}
			>
				{readOnly && (
					<p role="status" className="mb-6 text-sm text-amber-800">
						این نقش سیستمی است و فقط مدیر سیستم (
						<code className="mx-1">system-admin</code>
						) یا کاربر نوع سیستم می‌تواند آن را ویرایش کند. ذخیره غیرفعال است.
					</p>
				)}
				{isSuperAdminRole && !readOnly && (
					<p role="status" className="mb-6 text-sm text-amber-800">
						نقش{" "}
						<code className="mx-1">{SUPER_ADMIN_ROLE}</code> حذف‌نشدنی است؛
						برچسب سیستمی و نام آن قفل‌اند. مجوز کامل (
						<code className="mx-1">manage</code> روی{" "}
						<code className="mx-1">all</code>) با seed حفظ می‌شود.
					</p>
				)}
				{isSystemLabeledRole(role) && !readOnly && !isSuperAdminRole && (
					<p role="status" className="mb-6 text-sm text-slate-600">
						برچسب سیستمی فعال است؛ برداشتن آن فقط برای مدیر سیستم مجاز است.
					</p>
				)}

				<div className="grid grid-cols-12 gap-x-10 gap-y-6">
					<div className="col-span-3 col-start-1">
						<label htmlFor="title">عنوان:</label>
						<Input
							className="mt-2"
							id="title"
							disabled={readOnly}
							{...register("title", {
								required: {
									message: messages.validation.required,
									value: true,
								},
							})}
						/>
						<FieldError error={errors["title"]} />
					</div>

					<div className="col-span-3 col-start-1">
						<label htmlFor="name">نام:</label>
						<Input
							className="mt-2"
							id="name"
							disabled={readOnly || isSuperAdminRole}
							{...register("name", {
								required: {
									message: messages.validation.required,
									value: true,
								},
							})}
						/>
						<FieldError error={errors["name"]} />
					</div>

					<div className="col-span-3 col-start-1">
						<label htmlFor="parent">والد:</label>
						<div className="mt-2">
							<Select
								id="parent"
								items={roles
									?.filter((x) => x.id !== id)
									.map((x) => {
										return { label: x.title, value: x.id };
									})}
								optional
								disabled={readOnly}
								value={fields["parent"]}
								onLeave={() => {
									trigger("parent");
								}}
								onMutate={(v) => {
									if (readOnly) return;
									setValue("parent", v, {
										shouldDirty: true,
										shouldTouch: true,
										shouldValidate: true,
									});
								}}
							/>
						</div>
						<FieldError error={errors["parent"]} />
					</div>

					<div className="col-span-full col-start-1">
						<label>برچسب‌ها:</label>
						<div className="mt-2">
							<RoleLabelsField
								value={labels}
								onChange={setLabels}
								suggestions={labelSuggestions}
								disabled={readOnly}
								lockSystemLabel={isSuperAdminRole}
							/>
						</div>
					</div>

					<div className="col-span-full col-start-1">
						<label>دسترسی‌ها:</label>
						<div className="mt-2">
							<RolePermissionsField
								value={permissions}
								onChange={setPermissions}
								onReady={setPermissionsReady}
								disabled={readOnly}
							/>
						</div>
					</div>
				</div>

				<div className="mt-12">
					{errors.root?.server && (
						<p role="alert" className="mb-3 text-sm text-red-700">
							{errors.root.server.message}
						</p>
					)}
					{!readOnly && (
						<Button
							disabled={!permissionsReady || isSubmitting || isSubmitSuccessful}
							variant="primary"
						>
							<span>ویرایش</span>
							{isSubmitting && <Loading intent="white" size="xs" />}
						</Button>
					)}
				</div>
			</form>
		</>
	);
}
