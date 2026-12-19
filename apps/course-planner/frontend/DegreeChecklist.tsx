import type {
  AuditResult,
  AuditStatus,
  RequirementResult,
} from "@/apps/course-planner/backend/degreeAudit";

const statusLabel: Record<AuditStatus, string> = {
  met: "Done",
  in_progress: "In progress",
  unmet: "Not done",
  manual_check: "See catalog",
};

const statusClassName: Record<AuditStatus, string> = {
  met: "text-green-700",
  in_progress: "text-amber-700",
  unmet: "text-neutral-500",
  manual_check: "text-neutral-500",
};

function UnitsBar({ label, completed, required }: { label: string; completed: number; required: number }) {
  const percent = required > 0 ? Math.min(completed / required, 1) * 100 : 0;

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={required}
      aria-valuenow={Math.min(completed, required)}
      aria-valuetext={`${completed} of ${required} units`}
      className="mt-2 h-2 overflow-hidden rounded-full bg-neutral-200"
    >
      <div className="h-full rounded-full bg-neutral-900" style={{ width: `${percent}%` }} />
    </div>
  );
}

function CheckItem({ code, done, note }: { code: string; done: boolean; note?: string }) {
  return (
    <li className="flex items-center gap-2 text-sm">
      <span
        aria-hidden="true"
        className={`inline-flex size-4 shrink-0 items-center justify-center rounded border text-[10px] ${
          done ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-300 bg-white"
        }`}
      >
        {done ? "✓" : ""}
      </span>
      <span className="sr-only">{done ? "Completed: " : "Not completed: "}</span>
      <span className={done ? "text-neutral-900" : "text-neutral-600"}>{code}</span>
      {note ? <span className="text-xs text-amber-700">{note}</span> : null}
    </li>
  );
}

/** How many parts under a group can't be checked from a transcript. */
function catalogChecks(requirement: RequirementResult): number {
  return requirement.children.reduce(
    (count, child) => count + (child.status === "manual_check" ? 1 : 0) + catalogChecks(child),
    0,
  );
}

/** Started but not finished: worth opening straight away. */
function started(requirement: RequirementResult): boolean {
  if (requirement.status === "met" || requirement.status === "manual_check") return false;
  return (
    requirement.status === "in_progress" ||
    requirement.unitsCompleted > 0 ||
    requirement.appliedCourses.length > 0 ||
    requirement.children.some((child) => child.status === "met" || started(child))
  );
}

function RequirementBody({ requirement, depth }: { requirement: RequirementResult; depth: number }) {
  const hasCourses =
    requirement.appliedCourses.length > 0 || requirement.missingCourses.length > 0;

  return (
    <>
      {hasCourses ? (
        <ul className="mt-3 flex flex-col gap-1.5">
          {requirement.appliedCourses.map((course) => (
            <CheckItem
              key={`applied-${course.code}`}
              code={course.code}
              done={!course.inProgress}
              note={course.inProgress ? "In progress" : undefined}
            />
          ))}
          {requirement.missingCourses.map((code) => (
            <CheckItem key={`missing-${code}`} code={code} done={false} />
          ))}
        </ul>
      ) : null}

      {depth === 0 && !hasCourses && requirement.children.length === 0 ? (
        <p className="mt-2 text-xs text-neutral-500">Check this requirement in the SJSU catalog.</p>
      ) : null}

      {requirement.children.length > 0 ? (
        <div className="mt-3 flex flex-col gap-4 border-l border-neutral-200 pl-4">
          {requirement.children.map((child, index) => (
            <ChildRequirement key={`${index}-${child.title}`} requirement={child} depth={depth + 1} />
          ))}
        </div>
      ) : null}
    </>
  );
}

function ChildRequirement({ requirement, depth }: { requirement: RequirementResult; depth: number }) {
  const manual = requirement.status === "manual_check"; // Counted once in the group's note instead.
  const Heading = depth === 1 ? "h3" : "h4";
  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <Heading className="text-sm font-semibold text-neutral-900">{requirement.title}</Heading>
        {manual ? null : (
          <span className={`shrink-0 text-xs font-medium ${statusClassName[requirement.status]}`}>
            {statusLabel[requirement.status]}
          </span>
        )}
      </div>
      {requirement.unitsRequired && !manual ? (
        <>
          <p className="mt-1 text-xs text-neutral-500">
            {requirement.unitsCompleted} / {requirement.unitsRequired} units
          </p>
          <UnitsBar label={requirement.title} completed={requirement.unitsCompleted} required={requirement.unitsRequired} />
        </>
      ) : null}
      <RequirementBody requirement={requirement} depth={depth} />
    </div>
  );
}

/** A top-level group: one line with its status and progress, opened for the detail. */
function RequirementGroup({ requirement }: { requirement: RequirementResult }) {
  const checks = catalogChecks(requirement);
  return (
    <details open={started(requirement)} className="degree-group group py-3">
      <summary className="flex cursor-pointer list-none items-start gap-3 [&::-webkit-details-marker]:hidden">
        <span aria-hidden="true" className="mt-0.5 w-3 shrink-0 text-neutral-400 transition-transform group-open:rotate-90">›</span>
        <span className="min-w-0 flex-1">
          <span className="flex items-start justify-between gap-3">
            <span className="text-sm font-semibold text-neutral-900">{requirement.title}</span>
            <span className={`shrink-0 text-xs font-medium ${statusClassName[requirement.status]}`}>
              {statusLabel[requirement.status]}
            </span>
          </span>
          {requirement.unitsRequired ? (
            <span className="block">
              <span className="mt-1 block text-xs text-neutral-500">
                {requirement.unitsCompleted} / {requirement.unitsRequired} units
              </span>
              <UnitsBar label={requirement.title} completed={requirement.unitsCompleted} required={requirement.unitsRequired} />
            </span>
          ) : null}
        </span>
      </summary>
      <div className="pl-6">
        {checks > 0 ? (
          <p className="mt-2 text-xs text-neutral-500">
            {checks === 1 ? "1 of these needs" : `${checks} of these need`} checking in the SJSU catalog.
          </p>
        ) : null}
        <RequirementBody requirement={requirement} depth={0} />
      </div>
    </details>
  );
}

export function DegreeChecklist({ audit }: { audit: AuditResult }) {
  const { required, completed, inProgress } = audit.totalUnits;

  return (
    <section aria-label="Degree progress" className="mt-6 max-w-3xl">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold text-neutral-900">Degree progress</h2>
        <a
          href={audit.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs text-neutral-500 underline hover:text-neutral-900"
        >
          {audit.programName}
        </a>
      </div>

      {required ? (
        <div className="mt-3">
          <p className="text-xs text-neutral-500">
            {completed} / {required} units
            {inProgress > 0 ? ` (+${inProgress} in progress)` : ""}
          </p>
          <UnitsBar label="Units toward the degree" completed={completed} required={required} />
        </div>
      ) : null}

      <div className="mt-6 divide-y divide-neutral-200 border-y border-neutral-200">
        {audit.requirements.map((requirement, index) => (
          <RequirementGroup key={`${index}-${requirement.title}`} requirement={requirement} />
        ))}
      </div>
    </section>
  );
}