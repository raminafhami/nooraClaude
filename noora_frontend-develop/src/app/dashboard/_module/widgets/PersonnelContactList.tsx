"use client";

import { Users } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import {
	Card,
	CardContent,
	CardHeader,
	CardNav,
	CardTitle,
} from "@/components/ui/card";
import { getGroupByName } from "@/identity/groups/services/getGroupByName";
import { UserLookupSelect } from "@/identity/users/components/UserLookupSelect";
import { User } from "@/identity/users/models/User";
import { UserLookup } from "@/identity/users/models/UserLookup";
import { UserType } from "@/identity/users/models/UserType";
import getUserById from "@/identity/users/services/getUserById";
import { getUsers } from "@/identity/users/services/getUsers";
import { asNavigationProp } from "@/utils/asNavigationProp";

import { SvgBorder } from "./SvgBorder";

const PersonnelContactList = () => {
	const [searchUser, setSearchUser] = useState<UserLookup>();
	const [personnel, setPerssonel] = useState<User>();
	const [firstFourUsers, setFirstFourUsers] = useState<User[]>([]);

	useEffect(() => {
		const loadContacts = async () => {
			const contacts = getUsers({
				pagination: { page: 0, pageSize: 10 },
				populate: ["userFiles"],
			}).then(({ items }) => {
				const withImage = items.filter((user) => user.image);
				setFirstFourUsers(withImage.slice(0, 4));
				return withImage[0];
			}).catch(() => undefined);

			const chief = getGroupByName(null, "ceo").then(async (group) => {
				if (!group) return undefined;
				const { items } = await getUsers({
					filters: { groups: group.id },
					pagination: { page: 0, pageSize: 1 },
					populate: ["userFiles", "branchId", "personnel"],
				});
				return items[0];
			}).catch(() => undefined);

			const [fallback, ceo] = await Promise.all([contacts, chief]);
			setPerssonel(ceo ?? fallback);
		};
		loadContacts();
	}, []);

	const findPersonnel = useCallback(async () => {
		if (!searchUser?.id) return;

		try {
			const res = await getUserById(searchUser?.id);

			setPerssonel(res);
		} catch (err) {
			console.error(err);
		}
	}, [searchUser?.id]);

	useEffect(() => {
		if (searchUser) {
			findPersonnel();
		}
	}, [findPersonnel, searchUser]);

	return (
		<Card className="px-3 pb-1.5">
			<CardHeader orientation="horizontal" className="gap-2 px-1 py-1.5">
				<CardTitle className="gap-2 whitespace-normal font-bold">
					<Users aria-hidden="true" className="size-5 shrink-0 text-orange-500" />
					فهرست تماس کارکنان
				</CardTitle>
				<CardNav>
					<div
						className="relative flex items-center"
						style={{ minWidth: `${firstFourUsers.length * 27 + 12}px` }}
					>
						{firstFourUsers &&
							firstFourUsers.map((user: User, index) => {
								return (
									<div
										key={user.id}
										className="absolute size-11"
										style={{
											left: `${index * 27}px`,
											zIndex: firstFourUsers.length + index,
										}}
									>
										<SvgBorder
											strokeColor="#EF9B20"
											strokeWidth="1px"
											url={
												user.image?.id !== ""
													? `/api/users/${user.image?.id}`
													: "/images/avatar.png"
											}
										/>
									</div>
								);
							})}
					</div>
				</CardNav>
			</CardHeader>
			<CardContent className="p-0">
				<div className="flex w-full flex-col gap-y-1.5">
					<UserLookupSelect
						placeholder="جستجوی نام پرسنل"
						type={UserType.Personnel}
						value={searchUser}
						onValueChange={(value: any) => {
							setSearchUser(value);
						}}
					/>
					{personnel ? (
						<div className="flex items-center gap-3 rounded-2xl border border-white/80 bg-white/25 px-2 py-1">
							{personnel && (
								<div className="size-16 shrink-0">
									<SvgBorder
										strokeColor="#E5E7EB"
										strokeWidth="0.5px"
										url={
											personnel.image?.id
												? `/api/users/${personnel.image?.id}`
												: "/images/avatar.png"
										}
									/>
								</div>
							)}

							<div className="flex min-w-0 flex-col gap-y-0.5 break-words">
								<span>
									{personnel?.fullname}
									{personnel.branch &&
										" شعبه " + asNavigationProp(personnel.branch).title}
								</span>
								<span>{personnel?.email || "-"}</span>
								<span>
									{personnel.personnel?.[0]?.internalPhoneNo
										? "داخلی " + personnel.personnel[0].internalPhoneNo + " - "
										: ""}
									{personnel?.phoneNo || "-"}
								</span>
							</div>
						</div>
					) : (
						<div className="flex items-center gap-3 rounded-2xl border border-gray-200 px-2 py-1">
							<div className="size-16 shrink-0">
								<SvgBorder
									strokeColor="#E5E7EB"
									strokeWidth="0.5px"
									url={"/images/avatar.png"}
								/>
							</div>

							<div className="flex min-w-0 flex-col gap-y-0.5 break-words">
								<span>-</span>
								<span>-</span>
								<span>-</span>
							</div>
						</div>
					)}
				</div>
			</CardContent>
		</Card>
	);
};

export { PersonnelContactList };
