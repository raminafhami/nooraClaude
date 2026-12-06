"use client";

import { AiWidget } from "./widgets/AiWidget";
import { HeroVisualCard } from "./widgets/HeroVisualCard";
import { KpiInfo } from "./widgets/KpiInfo";
import { NotesWidget } from "./widgets/NotesWidget";
import { NotificationsWidget } from "./widgets/NotificationsWidget";
import { PersonnelContactList } from "./widgets/PersonnelContactList";
import { TicketsWidget } from "./widgets/TicketsWidget";
import { WelcomeBoard } from "./widgets/WelcomeBoard";

function DashboardClient() {
	return (
		<div className="h-full space-y-5 rounded-3xl bg-[#E8EEF4]/px-1 pb-5 pt-1 sm:px-0">
			{/* Row 1 RTL (right→left): illustration | welcome/clock | performance */}
			<div className="grid grid-cols-12 gap-5">
				<HeroVisualCard />
				<WelcomeBoard />
				<KpiInfo />
			</div>
			{/* Row 2 RTL: tickets (right) | notes (left) */}
			<div className="grid grid-cols-12 gap-5">
				<TicketsWidget />
				<NotesWidget />
			</div>
			{/* Row 3 RTL: announcements | contacts | AI CTA */}
			<div className="grid grid-cols-12 gap-5">
				<NotificationsWidget />
				<PersonnelContactList />
				<AiWidget />
			</div>
		</div>
	);
}

export { DashboardClient };
