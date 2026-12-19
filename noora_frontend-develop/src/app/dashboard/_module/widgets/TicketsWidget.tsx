"use client";

import { Ticket } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Tooltip } from "react-tooltip";

import GetAllTickets from "@/api/ticketsapi/getAllTickets";
import { useLoggedInUser } from "@/auth/hooks/useLoggedInUser";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardHeader,
	CardNav,
	CardTitle,
} from "@/components/ui/card";
import { DateTime } from "@/components/ui/datetime";
import { DynamicLink } from "@/components/ui/dynamic-link";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { Loading } from "@/ui/Loader";
import { getDynamicUrl } from "@/utils/url/getDynamicUrl";

function TicketsWidget() {
	const { identity: { id, groups } } = useLoggedInUser();
	const router = useRouter();
	const [isLoading, setIsLoading] = useState<boolean>(false);
	const [tickets, setTickets] = useState<any>();

	const loadTickets = useCallback(async () => {
		try {
			setIsLoading(true);

			let response = await GetAllTickets({
				page: 0,
				size: 5,
				user: { id, groups },
			});

			setTickets(response.result.data);
		} catch (err) {
			console.error(err);
		} finally {
			setIsLoading(false);
		}
	}, [id, groups]);

	useEffect(() => {
		loadTickets();
	}, [loadTickets]);

	return (
		<Card className="min-h-[21.25rem] overflow-hidden px-3">
			<CardHeader orientation="horizontal" className="p-3">
				<CardTitle className="gap-2 font-bold">
					<Ticket aria-hidden="true" className="size-5 text-orange-500" />
					تیکت‌ها
				</CardTitle>
				<CardNav>
					<DynamicLink href="/dashboard/tickets-list">
						<Button variant="outline" className="h-8 bg-white/45 text-xs font-bold">مشاهده همه</Button>
					</DynamicLink>
				</CardNav>
			</CardHeader>
			<CardContent className="p-0">
				<Table
					className="min-w-[34rem] bg-transparent [&_td]:px-3 [&_td]:py-1 [&_td>div]:space-y-0 [&_th]:h-9 [&_th]:px-3 [&_th]:font-bold"
					slotProps={{
						wrapper: { className: "pb-3" },
						root: {
							className: "rounded-xl border-white/60 bg-white/25",
						},
					}}
				>
					<TableHeader className="bg-slate-200/45">
						<TableRow>
							<TableHead className="w-20">#</TableHead>
							<TableHead>موضوع</TableHead>
							<TableHead className="w-52">ارسال کننده</TableHead>
							<TableHead className="w-52">مسئول مربوطه</TableHead>
							<TableHead className="w-36">اولویت</TableHead>
							<TableHead className="w-36">زمان ایجاد</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody className="cursor-pointer text-slate-900 [&_tr]:border-white/75 [&_tr:nth-child(even)]:bg-white/25">
						{isLoading ? (
							<TableRow>
								<TableCell>
									<Loading size="sm">در حال بارگزاری...</Loading>
								</TableCell>
							</TableRow>
						) : tickets?.length ? (
							tickets.map((ticket: any) => (
								<TableRow
									onClick={() =>
										router.push(
											getDynamicUrl(
												`/dashboard/tickets-list?ticketId=${ticket.id}`,
											),
										)
									}
									key={ticket.id}
								>
									<TableCell className="cursor-pointer">
										{ticket.ticketNo ? ticket.ticketNo : "-"}
									</TableCell>

									<TableCell>{ticket.subject ? ticket.subject : "-"}</TableCell>

									<TableCell>
										{ticket.createdBy
											? `${ticket.createdBy.name} ${ticket.createdBy.lastname}`
											: "-"}
									</TableCell>

									<TableCell>
										{ticket.assignee ? (
											`${ticket?.assignee.name} ${ticket?.assignee.lastname}`
										) : (
											<>-</>
										)}
									</TableCell>

									<TableCell
										className={`${
											ticket?.priority === 3
												? "text-red-700"
												: ticket?.priority === 2
													? "text-green-700"
													: ticket?.priority === 1
														? "text-blue-700"
														: ""
										}`}
									>
										<div
											className={cn(
												ticket.priority === 3 && "bg-red-100 text-red-700",
												ticket.priority === 2 &&
													"bg-orange-100 text-orange-700",
												ticket.priority === 1 && "bg-green-100 text-green-700",
												"w-16 rounded-lg py-1 text-center",
											)}
										>
											<div>
												{ticket.priority
													? `${
															ticket?.priority === 3
																? "زیاد"
																: ticket?.priority === 2
																	? "متوسط"
																	: ticket?.priority === 1
																		? "کم"
																		: "-"
														}`
													: "-"}
											</div>
										</div>
									</TableCell>

									<TableCell className="p-4">
										<DateTime date={ticket.createdAt} />
									</TableCell>
								</TableRow>
							))
						) : (
							""
						)}
						{!isLoading && (!tickets || tickets?.length === 0) && (
							<TableRow data-static>
								<TableCell className="text-start" colSpan={100}>
									موردی یافت نشد...
								</TableCell>
							</TableRow>
						)}
						<Tooltip id={`assigne`}>اختصاص به من</Tooltip>
					</TableBody>
				</Table>
			</CardContent>
		</Card>
	);
}

export { TicketsWidget };
