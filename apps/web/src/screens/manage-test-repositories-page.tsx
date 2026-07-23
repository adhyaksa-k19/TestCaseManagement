import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { type TestRepository, type TestRepositoryCreateInput } from "@tcm/contracts";
import { FolderCog, Pencil, Plus, Trash2, X } from "lucide-react";
import { type FormEvent, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { useProject } from "@/lib/project-context";
import {
  createTestRepository,
  deleteTestRepository,
  listTestRepositories,
  updateTestRepository
} from "@/lib/test-repository-store";

const emptyForm: TestRepositoryCreateInput = {
  name: "",
  description: "",
  purpose: ""
};

export function ManageTestRepositoriesPage() {
  const queryClient = useQueryClient();
  const { selectedProject, selectedProjectId } = useProject();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRepositoryId, setEditingRepositoryId] = useState<string | null>(null);
  const [repositoryPendingDelete, setRepositoryPendingDelete] = useState<TestRepository | null>(null);
  const [formValues, setFormValues] = useState<TestRepositoryCreateInput>(emptyForm);
  const [isDuplicateEnabled, setIsDuplicateEnabled] = useState(false);

  const repositoriesQuery = useQuery({
    queryKey: ["test-repositories", selectedProjectId],
    queryFn: () => listTestRepositories(selectedProjectId),
    enabled: Boolean(selectedProjectId)
  });
  const repositories = repositoriesQuery.data ?? [];
  const editingRepository = useMemo(
    () => repositories.find((repository) => repository.id === editingRepositoryId) ?? null,
    [editingRepositoryId, repositories]
  );

  const createMutation = useMutation({
    mutationFn: (input: TestRepositoryCreateInput) => createTestRepository(selectedProjectId, input),
    onSuccess: () => {
      closeModal();
      queryClient.invalidateQueries({ queryKey: ["test-repositories", selectedProjectId] });
    }
  });

  const updateMutation = useMutation({
    mutationFn: (input: TestRepositoryCreateInput) =>
      updateTestRepository(selectedProjectId, editingRepositoryId ?? "", input),
    onSuccess: () => {
      closeModal();
      queryClient.invalidateQueries({ queryKey: ["test-repositories", selectedProjectId] });
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (repositoryId: string) => deleteTestRepository(selectedProjectId, repositoryId),
    onSuccess: () => {
      setRepositoryPendingDelete(null);
      queryClient.invalidateQueries({ queryKey: ["test-repositories", selectedProjectId] });
      queryClient.invalidateQueries({ queryKey: ["test-cases", selectedProjectId] });
    }
  });

  function closeModal() {
    setIsModalOpen(false);
    setEditingRepositoryId(null);
    setFormValues(emptyForm);
    setIsDuplicateEnabled(false);
  }

  function openCreateModal() {
    setEditingRepositoryId(null);
    setFormValues(emptyForm);
    setIsDuplicateEnabled(false);
    setIsModalOpen(true);
  }

  function openEditModal(repository: TestRepository) {
    setEditingRepositoryId(repository.id);
    setFormValues({
      name: repository.name,
      description: repository.description ?? "",
      purpose: repository.purpose ?? ""
    });
    setIsDuplicateEnabled(false);
    setIsModalOpen(true);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = {
      name: formValues.name.trim(),
      description: formValues.description?.trim() || undefined,
      purpose: formValues.purpose?.trim() || undefined,
      duplicateFromRepositoryId:
        !editingRepository && isDuplicateEnabled ? formValues.duplicateFromRepositoryId : undefined
    };

    if (!input.name) return;

    if (editingRepository) {
      updateMutation.mutate(input);
      return;
    }

    createMutation.mutate(input);
  }

  return (
    <div className="grid gap-6">
      <header className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-primary">
            {selectedProject?.name ?? "Selected project"}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-normal sm:text-3xl">Manage repositories</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Atur repository test case untuk baseline, major changes, revamp, atau scenario khusus dalam project ini.
          </p>
        </div>
        <Button className="w-full sm:w-fit" type="button" onClick={openCreateModal}>
          <Plus size={16} />
          Create repository
        </Button>
      </header>

      <section className="grid gap-4">
        <h2 className="text-base font-semibold">Repository list</h2>
        <div className="overflow-hidden rounded-md border border-border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <thead className="bg-muted text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-semibold">Repository</th>
                  <th className="px-4 py-3 font-semibold">Purpose</th>
                  <th className="px-4 py-3 font-semibold">Description</th>
                  <th className="px-4 py-3 font-semibold">Updated</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {repositories.map((repository) => (
                  <tr className="border-t border-border" key={repository.id}>
                    <td className="px-4 py-3">
                      <Link
                        className="font-medium text-foreground transition hover:text-primary"
                        search={{ repositoryId: repository.id }}
                        to="/test-cases"
                      >
                        {repository.name}
                      </Link>
                      <p className="text-xs text-muted-foreground">{repository.id}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded bg-muted px-2 py-1 text-xs font-medium text-primary">
                        {repository.purpose || "general"}
                      </span>
                    </td>
                    <td className="max-w-md px-4 py-3 text-muted-foreground">
                      {repository.description || "No description"}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {new Date(repository.updatedAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Button type="button" variant="secondary" onClick={() => openEditModal(repository)}>
                          <Pencil size={16} />
                          Edit
                        </Button>
                        <Button
                          className="text-danger"
                          disabled={repositories.length === 1}
                          type="button"
                          variant="ghost"
                          onClick={() => setRepositoryPendingDelete(repository)}
                        >
                          <Trash2 size={16} />
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {isModalOpen ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 px-4 py-6">
          <div className="w-full max-w-2xl rounded-md border border-border bg-card shadow-xl">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div className="flex items-center gap-2">
                <FolderCog size={18} />
                <h2 className="text-base font-semibold">
                  {editingRepository ? "Update repository" : "Create repository"}
                </h2>
              </div>
              <button
                aria-label="Close modal"
                className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                type="button"
                onClick={closeModal}
              >
                <X size={18} />
              </button>
            </div>
            <form className="grid gap-4 p-5" onSubmit={handleSubmit}>
              <Field label="Repository name">
                <Input
                  placeholder="Revamp Checkout Repository"
                  value={formValues.name}
                  onChange={(event) => setFormValues((current) => ({ ...current, name: event.target.value }))}
                />
              </Field>
              <Field label="Purpose">
                <Input
                  placeholder="baseline, revamp, scenario khusus"
                  value={formValues.purpose ?? ""}
                  onChange={(event) => setFormValues((current) => ({ ...current, purpose: event.target.value }))}
                />
              </Field>
              <Field label="Description">
                <Textarea
                  placeholder="Repository ini dipakai untuk kumpulan scenario tertentu."
                  value={formValues.description ?? ""}
                  onChange={(event) =>
                    setFormValues((current) => ({ ...current, description: event.target.value }))
                  }
                />
              </Field>
              {!editingRepository ? (
                <div className="grid gap-3 rounded-md border border-border bg-background p-3">
                  <label className="flex items-center gap-2 text-sm font-medium">
                    <input
                      checked={isDuplicateEnabled}
                      className="size-4 accent-[var(--primary)]"
                      disabled={repositories.length === 0}
                      type="checkbox"
                      onChange={(event) => {
                        const checked = event.target.checked;
                        setIsDuplicateEnabled(checked);
                        setFormValues((current) => ({
                          ...current,
                          duplicateFromRepositoryId: checked ? current.duplicateFromRepositoryId ?? repositories[0]?.id : undefined
                        }));
                      }}
                    />
                    Duplicate From
                  </label>
                  {isDuplicateEnabled ? (
                    <Field label="Source repository">
                      <Select
                        value={formValues.duplicateFromRepositoryId ?? repositories[0]?.id ?? ""}
                        onChange={(event) =>
                          setFormValues((current) => ({
                            ...current,
                            duplicateFromRepositoryId: event.target.value
                          }))
                        }
                      >
                        {repositories.map((repository) => (
                          <option key={repository.id} value={repository.id}>
                            {repository.name}
                          </option>
                        ))}
                      </Select>
                    </Field>
                  ) : null}
                </div>
              ) : null}
              <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
                <Button type="button" variant="secondary" onClick={closeModal}>
                  Cancel
                </Button>
                <Button disabled={createMutation.isPending || updateMutation.isPending} type="submit">
                  {editingRepository ? <Pencil size={16} /> : <Plus size={16} />}
                  {editingRepository ? "Save changes" : "Create repository"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {repositoryPendingDelete ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 px-4 py-6">
          <div className="w-full max-w-md rounded-md border border-border bg-card shadow-xl">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div className="flex items-center gap-2">
                <Trash2 className="text-danger" size={18} />
                <h2 className="text-base font-semibold">Delete repository?</h2>
              </div>
              <button
                aria-label="Close confirmation modal"
                className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                type="button"
                onClick={() => setRepositoryPendingDelete(null)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="grid gap-4 p-5">
              <p className="text-sm text-muted-foreground">
                Repository{" "}
                <span className="font-medium text-foreground">{repositoryPendingDelete.name}</span> akan
                dihapus bersama test case di dalamnya.
              </p>
              <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
                <Button
                  disabled={deleteMutation.isPending}
                  type="button"
                  variant="secondary"
                  onClick={() => setRepositoryPendingDelete(null)}
                >
                  Cancel
                </Button>
                <Button
                  className="bg-danger text-white hover:bg-[#8f1c13]"
                  disabled={deleteMutation.isPending}
                  type="button"
                  onClick={() => deleteMutation.mutate(repositoryPendingDelete.id)}
                >
                  <Trash2 size={16} />
                  {deleteMutation.isPending ? "Deleting..." : "Delete repository"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
