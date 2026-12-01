import { ProcessStage } from "../models/ProcessStage";

type StageLike = ProcessStage & {
	nextStages?: string[];
	conditionsExp?: Array<{
		expression?: string;
		name?: string;
		onTrueNextStage?: string;
	}>;
};

const RETURN_EDGE_RE = /return|reject|cancel|برگشت|بازگشت/i;

function isStartStage(stage: StageLike): boolean {
	const sub = (stage.subType || "").toLowerCase();
	const key = (stage.key || "").toLowerCase();
	return (
		stage.type === "start" ||
		sub === "start" ||
		sub.startsWith("start") ||
		key.startsWith("startevent")
	);
}

function edgeMeta(
	stage: StageLike,
): Array<{ target: string; meta: string }> {
	const edges: Array<{ target: string; meta: string }> = [];
	const seen = new Set<string>();

	for (const target of stage.nextStages ?? []) {
		if (!target || seen.has(target)) continue;
		seen.add(target);
		edges.push({ target, meta: "next" });
	}

	for (const condition of stage.conditionsExp ?? []) {
		const target = condition.onTrueNextStage;
		if (!target || seen.has(target)) continue;
		seen.add(target);
		edges.push({
			target,
			meta: condition.expression || condition.name || "",
		});
	}

	return edges;
}

/** Prefer forward paths; deprioritize return/reject loops. */
function preferredTargets(stage: StageLike): string[] {
	const edges = edgeMeta(stage);
	const nonReturn = edges.filter((e) => !RETURN_EDGE_RE.test(e.meta));
	const chosen = nonReturn.length > 0 ? nonReturn : edges;
	const primary = stage.nextStages?.[0];

	return chosen
		.slice()
		.sort((a, b) => {
			const aPrimary = a.target === primary ? 0 : 1;
			const bPrimary = b.target === primary ? 0 : 1;
			if (aPrimary !== bPrimary) return aPrimary - bPrimary;
			return 0;
		})
		.map((e) => e.target);
}

/**
 * Order stages by BPMN sequence-flow graph (start → nextStages /
 * conditionsExp), preferring the happy path over return loops.
 * Unreachable stages keep their original relative order at the end.
 */
function sortStagesByFlowOrder<T extends StageLike>(stages: T[]): T[] {
	if (stages.length <= 1) return stages;

	const byKey = new Map<string, T>();
	for (const stage of stages) {
		if (stage.key) byKey.set(stage.key, stage);
	}

	let starts = stages.filter(isStartStage);
	if (starts.length === 0) {
		const incoming = new Set<string>();
		for (const stage of stages) {
			for (const edge of edgeMeta(stage)) incoming.add(edge.target);
		}
		starts = stages.filter((s) => s.key && !incoming.has(s.key));
	}
	if (starts.length === 0) return stages;

	const visited = new Set<string>();
	const orderedKeys: string[] = [];
	const queue: string[] = starts
		.map((s) => s.key)
		.filter((key): key is string => Boolean(key));

	while (queue.length > 0) {
		const key = queue.shift()!;
		if (visited.has(key)) continue;
		visited.add(key);
		orderedKeys.push(key);

		const stage = byKey.get(key);
		if (!stage) continue;
		for (const target of preferredTargets(stage)) {
			if (!visited.has(target) && byKey.has(target)) {
				queue.push(target);
			}
		}
	}

	const ordered: T[] = [];
	const used = new Set<T>();
	for (const key of orderedKeys) {
		const stage = byKey.get(key);
		if (stage && !used.has(stage)) {
			ordered.push(stage);
			used.add(stage);
		}
	}
	for (const stage of stages) {
		if (!used.has(stage)) ordered.push(stage);
	}
	return ordered;
}

export { sortStagesByFlowOrder };
