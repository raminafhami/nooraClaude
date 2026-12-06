"use client";

import cargoInspection from "/public/images/dashboard-cargo-inspection.png";
import Image from "next/image";

import styles from "./DashboardClient.module.css";
import { AiWidget } from "./widgets/AiWidget";
import { KpiInfo } from "./widgets/KpiInfo";
import { NotesWidget } from "./widgets/NotesWidget";
import { NotificationsWidget } from "./widgets/NotificationsWidget";
import { PersonnelContactList } from "./widgets/PersonnelContactList";
import { TicketsWidget } from "./widgets/TicketsWidget";
import { WelcomeBoard } from "./widgets/WelcomeBoard";

function DashboardClient() {
	return (
		<div className={styles.board}>
			<div className={`${styles.cards} ${styles.top}`}>
				<div className={styles.heroBackdrop} aria-hidden="true">
					<Image
						src={cargoInspection}
						alt=""
						fill
						priority
						sizes="(min-width: 1200px) 49vw, 100vw"
						className={styles.artwork}
					/>
				</div>
				<WelcomeBoard />
				<KpiInfo />
			</div>
			<div className={`${styles.cards} ${styles.middle}`}>
				<NotesWidget />
				<TicketsWidget />
			</div>
			<div className={`${styles.cards} ${styles.bottom}`}>
				<AiWidget />
				<PersonnelContactList />
				<NotificationsWidget />
			</div>
		</div>
	);
}

export { DashboardClient };
