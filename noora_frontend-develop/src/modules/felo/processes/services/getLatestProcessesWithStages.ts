import { Process } from "../models";
import getProcessByKey from "./getProcessByKey";
import { getProcesses } from "./getProcesses";

/**
 * Latest version of each process definition, including full stages
 * (list endpoint omits stages).
 */
async function getLatestProcessesWithStages(): Promise<Process[]> {
	const listed = await getProcesses({ sort: { key: "asc" } });
	const byKey = new Map<string, Process>();
	for (const process of listed) {
		byKey.set(process.key, process);
	}

	const results = await Promise.all(
		Array.from(byKey.keys()).map(async (key) => {
			try {
				return await getProcessByKey(key);
			} catch {
				return null;
			}
		}),
	);

	return results.filter((p): p is Process => Boolean(p));
}

export { getLatestProcessesWithStages };
