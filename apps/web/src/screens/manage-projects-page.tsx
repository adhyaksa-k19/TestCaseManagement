import { Building2, Pencil, Plus, Trash2, X } from "lucide-react";
import { type FormEvent, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { useProject } from "@/lib/project-context";
import {
  createProject,
  deleteProject,
  updateProject,
  type Project
} from "@/lib/project-store";

type ProjectFormValues = Omit<Project, "id">;

const emptyForm: ProjectFormValues = {
  code: "",
  name: "",
  product: "",
  corporate: "XCC Corporate"
};

export function ManageProjectsPage() {
  const { projects, selectedProjectId, setProjects, setSelectedProjectId } = useProject();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [projectPendingDelete, setProjectPendingDelete] = useState<Project | null>(null);
  const [formValues, setFormValues] = useState<ProjectFormValues>(emptyForm);

  const editingProject = useMemo(
    () => projects.find((project) => project.id === editingProjectId) ?? null,
    [editingProjectId, projects]
  );

  function resetForm() {
    setEditingProjectId(null);
    setFormValues(emptyForm);
    setIsModalOpen(false);
  }

  function openCreateModal() {
    setEditingProjectId(null);
    setFormValues(emptyForm);
    setIsModalOpen(true);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedForm = {
      code: formValues.code.trim().toUpperCase(),
      name: formValues.name.trim(),
      product: formValues.product.trim(),
      corporate: formValues.corporate.trim()
    };

    if (!normalizedForm.code || !normalizedForm.name || !normalizedForm.product || !normalizedForm.corporate) return;

    try {
      setIsSaving(true);
      if (editingProject) {
        const updatedProject = await updateProject({
          ...editingProject,
          ...normalizedForm
        });
        const nextProjects = projects.map((project) =>
          project.id === updatedProject.id ? updatedProject : project
        );
        setProjects(nextProjects);
      } else {
        const createdProject = await createProject(normalizedForm);
        const nextProjects = [...projects, createdProject];
        setProjects(nextProjects);
        setSelectedProjectId(createdProject.id);
      }

      resetForm();
    } finally {
      setIsSaving(false);
    }
  }

  function handleEdit(project: Project) {
    setEditingProjectId(project.id);
    setFormValues({
      code: project.code,
      name: project.name,
      product: project.product,
      corporate: project.corporate
    });
    setIsModalOpen(true);
  }

  function openDeleteModal(project: Project) {
    setProjectPendingDelete(project);
  }

  async function handleDelete() {
    if (!projectPendingDelete) return;

    try {
      setIsDeleting(true);
      const nextProjects = await deleteProject(projectPendingDelete.id);
      setProjects(nextProjects);

      if (selectedProjectId === projectPendingDelete.id) {
        setSelectedProjectId(nextProjects[0]?.id ?? "");
      }

      if (editingProjectId === projectPendingDelete.id) {
        resetForm();
      }

      setProjectPendingDelete(null);
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="grid gap-6">
      <header className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-primary">Corporate Workspace</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-normal sm:text-3xl">Manage project</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Atur daftar project atau product di dalam corporate, lalu pakai selector sidebar untuk berpindah repository test case.
          </p>
        </div>
        <Button className="w-full sm:w-fit" type="button" onClick={openCreateModal}>
          <Plus size={16} />
          Create project
        </Button>
      </header>

      <section className="grid gap-4">
        <h2 className="text-base font-semibold">Project list</h2>
        <div className="overflow-hidden rounded-md border border-border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead className="bg-muted text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-semibold">Project</th>
                  <th className="px-4 py-3 font-semibold">Code</th>
                  <th className="px-4 py-3 font-semibold">Product</th>
                  <th className="px-4 py-3 font-semibold">Corporate</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {projects.map((project) => (
                  <tr className="border-t border-border" key={project.id}>
                    <td className="px-4 py-3">
                      <p className="font-medium">{project.name}</p>
                      <p className="text-xs text-muted-foreground">{project.id}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded bg-muted px-2 py-1 text-xs font-medium text-primary">
                        {project.code}
                      </span>
                    </td>
                    <td className="px-4 py-3">{project.product}</td>
                    <td className="px-4 py-3">{project.corporate}</td>
                    <td className="px-4 py-3">
                      {project.id === selectedProjectId ? (
                        <span className="rounded bg-muted px-2 py-1 text-xs font-medium text-primary">Selected</span>
                      ) : (
                        <span className="text-xs text-muted-foreground">Available</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Button type="button" variant="secondary" onClick={() => handleEdit(project)}>
                          <Pencil size={16} />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          className="text-danger"
                          disabled={projects.length === 1}
                          onClick={() => openDeleteModal(project)}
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
                <Building2 size={18} />
                <h2 className="text-base font-semibold">{editingProject ? "Update project" : "Create project"}</h2>
              </div>
              <button
                aria-label="Close modal"
                className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                type="button"
                onClick={resetForm}
              >
                <X size={18} />
              </button>
            </div>
            <form className="grid gap-4 p-5" onSubmit={handleSubmit}>
              <div className="grid gap-3 sm:grid-cols-[0.6fr_1.4fr]">
                <Field label="Code">
                  <Input
                    placeholder="CORE"
                    value={formValues.code}
                    onChange={(event) =>
                      setFormValues((current) => ({ ...current, code: event.target.value.toUpperCase() }))
                    }
                  />
                </Field>
                <Field label="Project name">
                  <Input
                    placeholder="Commerce Platform"
                    value={formValues.name}
                    onChange={(event) => setFormValues((current) => ({ ...current, name: event.target.value }))}
                  />
                </Field>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Product">
                  <Input
                    placeholder="Web Product"
                    value={formValues.product}
                    onChange={(event) => setFormValues((current) => ({ ...current, product: event.target.value }))}
                  />
                </Field>
                <Field label="Corporate">
                  <Input
                    placeholder="XCC Corporate"
                    value={formValues.corporate}
                    onChange={(event) => setFormValues((current) => ({ ...current, corporate: event.target.value }))}
                  />
                </Field>
              </div>
              <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
                <Button type="button" variant="secondary" onClick={resetForm}>
                  Cancel
                </Button>
                <Button disabled={isSaving} type="submit">
                  {editingProject ? <Pencil size={16} /> : <Plus size={16} />}
                  {isSaving ? "Saving..." : editingProject ? "Save changes" : "Create project"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {projectPendingDelete ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 px-4 py-6">
          <div className="w-full max-w-md rounded-md border border-border bg-card shadow-xl">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div className="flex items-center gap-2">
                <Trash2 className="text-danger" size={18} />
                <h2 className="text-base font-semibold">Delete project?</h2>
              </div>
              <button
                aria-label="Close confirmation modal"
                className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                type="button"
                onClick={() => setProjectPendingDelete(null)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="grid gap-4 p-5">
              <p className="text-sm text-muted-foreground">
                Project <span className="font-medium text-foreground">{projectPendingDelete.name}</span> akan dihapus
                bersama test case di dalamnya. Aksi ini tidak bisa dibatalkan.
              </p>
              <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
                <Button
                  disabled={isDeleting}
                  type="button"
                  variant="secondary"
                  onClick={() => setProjectPendingDelete(null)}
                >
                  Cancel
                </Button>
                <Button
                  className="bg-danger text-white hover:bg-[#8f1c13]"
                  disabled={isDeleting}
                  type="button"
                  onClick={handleDelete}
                >
                  <Trash2 size={16} />
                  {isDeleting ? "Deleting..." : "Delete project"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
