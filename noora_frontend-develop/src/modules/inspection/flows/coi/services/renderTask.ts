import { Task } from "@/felo/tasks/models/Task";
import { TaskDetailsReturn } from "@/felo/tasks/models/TaskDetails";

export function renderTaskOfInspectionCoi(task: Task): TaskDetailsReturn {
  const formKey = task.key === "CertificatePreview" ? "CertificateTemplate" : task.key;
  const details = require(`../tasks/${formKey}/PhaseEntry`)[formKey];

  if (!details) {
    throw new Error();
  }

  return details;
}
