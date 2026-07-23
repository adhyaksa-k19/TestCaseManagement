import { zodResolver } from "@hookform/resolvers/zod";
import { type TestCaseCreateInput } from "@tcm/contracts";
import { Copy, GripVertical, Plus, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "./ui/button";
import { Field, Input, Select, Textarea } from "./ui/field";
import { ParentTreeSelect, type ParentTreeOption } from "./parent-tree-select";

const formSchema = z.object({
  title: z.string().min(1, "Title is required"),
  module: z.string(),
  owner: z.string(),
  priority: z.enum(["low", "medium", "high", "critical"]),
  status: z.enum(["draft", "ready", "blocked", "passed", "failed"]),
  preconditions: z.string().optional(),
  steps: z.array(
    z.object({
      id: z.string(),
      action: z.string(),
      dataUsed: z.string(),
      expectedResult: z.string()
    })
  ),
  parentSelection: z.string().optional(),
  tagsText: z.string().optional()
});

type TestCaseFormValues = z.infer<typeof formSchema>;

const defaultValues: TestCaseFormValues = {
  title: "",
  parentSelection: "",
  module: "",
  owner: "",
  priority: "medium",
  status: "draft",
  tagsText: "",
  preconditions: "",
  steps: [createEmptyStep()]
};

function createEmptyStep() {
  return { id: crypto.randomUUID(), action: "", dataUsed: "", expectedResult: "" };
}

export function TestCaseForm({
  onSubmit,
  onDuplicate,
  submitLabel = "Create test case",
  duplicateLabel = "Duplicate test case",
  isSubmitting,
  isDuplicating = false,
  initialValues,
  initialParentSelection = "",
  parentOptions = []
}: {
  onSubmit: (input: TestCaseCreateInput) => void;
  onDuplicate?: (input: TestCaseCreateInput) => void;
  submitLabel?: string;
  duplicateLabel?: string;
  isSubmitting: boolean;
  isDuplicating?: boolean;
  initialValues?: Partial<TestCaseCreateInput>;
  initialParentSelection?: string;
  parentOptions?: ParentTreeOption[];
}) {
  const [pendingDeleteStepIndex, setPendingDeleteStepIndex] = useState<number | null>(null);
  const [activeDropIndex, setActiveDropIndex] = useState<number | null>(null);
  const resolvedDefaultValues = useMemo(
    () => ({
      ...defaultValues,
      ...initialValues,
      parentSelection: initialParentSelection,
      tagsText: initialValues?.tags?.join(", ") ?? "",
      steps: initialValues?.steps?.length
        ? initialValues.steps.map((step) => ({ ...step, dataUsed: step.dataUsed ?? "" }))
        : [createEmptyStep()]
    }),
    [initialParentSelection, initialValues]
  );
  const form = useForm<TestCaseFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: resolvedDefaultValues
  });

  useEffect(() => {
    form.reset(resolvedDefaultValues);
  }, [form, initialParentSelection, initialValues]);

  const steps = useFieldArray({
    control: form.control,
    name: "steps"
  });

  function insertStep(index: number) {
    steps.insert(index, createEmptyStep());
  }

  function handleStepDrop(fromIndex: number, targetIndex: number) {
    const boundedTargetIndex = Math.max(0, Math.min(targetIndex, steps.fields.length));
    const nextIndex = fromIndex < boundedTargetIndex ? boundedTargetIndex - 1 : boundedTargetIndex;
    if (fromIndex !== nextIndex) {
      steps.move(fromIndex, nextIndex);
    }
    setActiveDropIndex(null);
  }

  function confirmDeleteStep() {
    if (pendingDeleteStepIndex === null) return;
    steps.remove(pendingDeleteStepIndex);
    setPendingDeleteStepIndex(null);
  }

  function toInput(values: TestCaseFormValues): TestCaseCreateInput {
    const { parentSelection, tagsText, ...testCase } = values;
    const [parentType, parentId] = parentSelection ? parentSelection.split(":") : [];
    return {
      ...testCase,
      parentType: parentType === "suite" || parentType === "scenario" ? parentType : undefined,
      parentId: parentId || undefined,
      tags: (tagsText ?? "")
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean)
    };
  }

  return (
    <form
      className="grid gap-4"
      onSubmit={form.handleSubmit((values) => {
        onSubmit(toInput(values));
        form.reset({ ...defaultValues, parentSelection: initialParentSelection });
      })}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Parent">
          <ParentTreeSelect
            options={parentOptions}
            value={form.watch("parentSelection") ?? ""}
            onChange={(value) => form.setValue("parentSelection", value)}
          />
        </Field>
        <Field label="Title" error={form.formState.errors.title?.message}>
          <Input {...form.register("title")} />
        </Field>
        <Field label="Module" error={form.formState.errors.module?.message}>
          <Input {...form.register("module")} />
        </Field>
        <Field label="Owner" error={form.formState.errors.owner?.message}>
          <Input {...form.register("owner")} />
        </Field>
        <Field label="Priority">
          <Select {...form.register("priority")}>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </Select>
        </Field>
        <Field label="Status">
          <Select {...form.register("status")}>
            <option value="draft">Draft</option>
            <option value="ready">Ready</option>
            <option value="blocked">Blocked</option>
            <option value="passed">Passed</option>
            <option value="failed">Failed</option>
          </Select>
        </Field>
        <Field label="Tags">
          <Input {...form.register("tagsText")} />
        </Field>
      </div>
      <Field label="Preconditions">
        <Textarea {...form.register("preconditions")} />
      </Field>
      <div className="grid gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Steps</h2>
          <Button
            type="button"
            variant="secondary"
            onClick={() => steps.append(createEmptyStep())}
          >
            <Plus size={16} />
            Add step
          </Button>
        </div>
        <StepInsertZone
          active={activeDropIndex === 0}
          index={0}
          onDropStep={handleStepDrop}
          onInsert={insertStep}
          onSetActive={setActiveDropIndex}
        />
        {steps.fields.map((step, index) => (
          <div key={step.id}>
            <div className="rounded-md border border-border bg-card p-3 shadow-sm">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    aria-label={`Drag step ${index + 1}`}
                    className="grid size-8 shrink-0 cursor-grab place-items-center rounded border border-border text-muted-foreground transition hover:border-primary/60 hover:text-foreground active:cursor-grabbing"
                    draggable
                    role="button"
                    tabIndex={0}
                    onDragStart={(event) => {
                      event.dataTransfer.effectAllowed = "move";
                      event.dataTransfer.setData("text/plain", String(index));
                    }}
                  >
                    <GripVertical size={16} />
                  </span>
                  <span className="rounded bg-muted px-2 py-1 text-xs font-semibold text-muted-foreground">
                    Step {index + 1}
                  </span>
                </div>
                <button
                  aria-label={`Delete step ${index + 1}`}
                  className="grid size-8 shrink-0 place-items-center rounded border border-border text-muted-foreground transition hover:border-danger/60 hover:text-danger"
                  type="button"
                  onClick={() => setPendingDeleteStepIndex(index)}
                >
                  <Trash2 size={15} />
                </button>
              </div>
              <div className="grid gap-3 xl:grid-cols-3">
                <Field label="Action" error={form.formState.errors.steps?.[index]?.action?.message}>
                  <Textarea {...form.register(`steps.${index}.action`)} />
                </Field>
                <Field label="Data Used" error={form.formState.errors.steps?.[index]?.dataUsed?.message}>
                  <Textarea {...form.register(`steps.${index}.dataUsed`)} />
                </Field>
                <Field label="Expected" error={form.formState.errors.steps?.[index]?.expectedResult?.message}>
                  <Textarea {...form.register(`steps.${index}.expectedResult`)} />
                </Field>
              </div>
            </div>
            <StepInsertZone
              active={activeDropIndex === index + 1}
              index={index + 1}
              onDropStep={handleStepDrop}
              onInsert={insertStep}
              onSetActive={setActiveDropIndex}
            />
          </div>
        ))}
      </div>
      <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
        {onDuplicate ? (
          <Button
            disabled={isDuplicating || isSubmitting}
            type="button"
            variant="secondary"
            onClick={form.handleSubmit((values) => onDuplicate(toInput(values)))}
          >
            <Copy size={16} />
            {duplicateLabel}
          </Button>
        ) : null}
        <Button disabled={isSubmitting || isDuplicating} type="submit">
          <Plus size={16} />
          {submitLabel}
        </Button>
      </div>
      {pendingDeleteStepIndex !== null ? (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-black/50 px-4">
          <div className="w-full max-w-md rounded-md border border-border bg-card shadow-xl">
            <div className="flex items-center gap-2 border-b border-border px-5 py-4">
              <Trash2 className="text-danger" size={18} />
              <h2 className="text-base font-semibold">Delete step</h2>
            </div>
            <div className="grid gap-4 p-5">
              <p className="text-sm text-muted-foreground">
                Step {pendingDeleteStepIndex + 1} akan dihapus dari test case ini.
              </p>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="secondary" onClick={() => setPendingDeleteStepIndex(null)}>
                  Cancel
                </Button>
                <Button type="button" variant="danger" onClick={confirmDeleteStep}>
                  <Trash2 size={16} />
                  Delete
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </form>
  );
}

function StepInsertZone({
  active,
  index,
  onDropStep,
  onInsert,
  onSetActive
}: {
  active: boolean;
  index: number;
  onDropStep: (fromIndex: number, targetIndex: number) => void;
  onInsert: (index: number) => void;
  onSetActive: (index: number | null) => void;
}) {
  return (
    <div
      className="group relative flex h-7 items-center"
      onDragLeave={(event) => {
        const nextTarget = event.relatedTarget;
        if (nextTarget instanceof Node && event.currentTarget.contains(nextTarget)) return;
        onSetActive(null);
      }}
      onDragOver={(event) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
        onSetActive(index);
      }}
      onDrop={(event) => {
        event.preventDefault();
        const fromIndex = Number(event.dataTransfer.getData("text/plain"));
        if (Number.isInteger(fromIndex)) {
          onDropStep(fromIndex, index);
        }
      }}
    >
      <span
        aria-hidden="true"
        className={[
          "h-px flex-1 rounded bg-border transition",
          active ? "bg-sky-400 shadow-[0_0_0_1px_rgba(56,189,248,0.2)]" : "group-hover:bg-sky-400/70"
        ].join(" ")}
      />
      <button
        className="absolute left-1/2 top-1/2 inline-flex h-7 -translate-x-1/2 -translate-y-1/2 items-center gap-1 rounded-full border border-border bg-card px-2 text-xs font-medium text-muted-foreground opacity-0 shadow-sm transition hover:border-primary/60 hover:text-foreground group-hover:opacity-100"
        type="button"
        onClick={() => onInsert(index)}
      >
        <Plus size={13} />
        Add step
      </button>
    </div>
  );
}
