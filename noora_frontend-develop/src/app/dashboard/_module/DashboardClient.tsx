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
		<div className="h-full space-y-5 bg-[#E8EEF4] pb-5 pt-1">
			{/* Row 1 RTL (right→left): illustration | welcome/clock | performance — 3|6|3 at xl+ */}
			<div className="grid grid-cols-12 items-stretch gap-5">
				<HeroVisualCard />
				<WelcomeBoard />
				<KpiInfo />
			</div>
			<div className="grid grid-cols-12 gap-5">
				<NotesWidget />
				<TicketsWidget />
			</div>
			<div className="grid grid-cols-12 gap-5">
				<AiWidget />
				<PersonnelContactList />
				<NotificationsWidget />
			</div>
		</div>
	);
}

export { DashboardClient };
