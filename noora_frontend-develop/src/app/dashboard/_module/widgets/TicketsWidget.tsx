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
		<Card className="flex flex-col px-3 pb-1.5">
			<CardHeader orientation="horizontal" className="shrink-0 flex-row items-center justify-between px-1 py-1.5">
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
			<CardContent className="min-h-0 flex-1 p-0">
				<Table
					className="min-w-[36rem] bg-transparent [&_td]:px-2 [&_td]:py-px [&_td>div]:space-y-0 [&_th]:h-7 [&_th]:px-2 [&_th]:font-bold"
					slotProps={{
						wrapper: { className: "h-full" },
						root: {
							className: "max-h-full rounded-xl border-white/60 bg-white/25",
						},
					}}
				>
					<TableHeader className="sticky top-0 bg-slate-100">
						<TableRow>
							<TableHead className="w-14">#</TableHead>
							<TableHead className="min-w-40">موضوع</TableHead>
							<TableHead className="w-[18%]">ارسال کننده</TableHead>
							<TableHead className="w-[18%]">مسئول مربوطه</TableHead>
							<TableHead className="w-24">اولویت</TableHead>
							<TableHead className="w-32">زمان ایجاد</TableHead>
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

									<TableCell className="break-words [overflow-wrap:anywhere]">{ticket.subject ? ticket.subject : "-"}</TableCell>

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

									<TableCell>
										<DateTime className="leading-[0.9375rem]" date={ticket.createdAt} />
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
