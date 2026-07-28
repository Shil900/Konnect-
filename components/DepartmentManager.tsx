"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Department = {
  id: string;
  name: string;
  description: string | null;
  memberCount: number;
  postCount: number;
};

type Employee = { id: string; name: string; team: string | null };

export default function DepartmentManager({
  initialDepartments,
  employees,
}: {
  initialDepartments: Department[];
  employees: Employee[];
}) {
  const router = useRouter();
  const [departments, setDepartments] = useState(initialDepartments);
  const [newName, setNewName] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [renaming, setRenaming] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [assignments, setAssignments] = useState<Record<string, string>>({});

  async function createDepartment(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/departments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newName.trim(), description: newDescription.trim() }),
      });
      if (res.ok) {
        const dept = await res.json();
        setDepartments((prev) => [...prev, { ...dept, memberCount: 0, postCount: 0 }]);
        setNewName("");
        setNewDescription("");
        router.refresh();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Couldn't create that department.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function renameDepartment(id: string) {
    const name = (renaming[id] ?? "").trim();
    if (!name || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/departments/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      if (res.ok) {
        setDepartments((prev) => prev.map((d) => (d.id === id ? { ...d, name } : d)));
        setRenaming((prev) => {
          const next = { ...prev };
          delete next[id];
          return next;
        });
        router.refresh();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Couldn't rename that department.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function deleteDepartment(id: string, name: string) {
    if (busy) return;
    if (!window.confirm(`Delete "${name}"? Posts made in it are kept but detached.`)) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/departments/${id}`, { method: "DELETE" });
      if (res.ok) {
        setDepartments((prev) => prev.filter((d) => d.id !== id));
        router.refresh();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Couldn't delete that department.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function reassign(userId: string) {
    const department = assignments[userId];
    if (department === undefined || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/reassign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, department }),
      });
      if (res.ok) {
        router.refresh();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Couldn't move that employee.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {error && <p className="text-sm text-red-600">{error}</p>}

      <section className="bg-white border border-gray-200 rounded-2xl p-5">
        <h2 className="text-sm font-semibold mb-3">Create a department</h2>
        <form onSubmit={createDepartment} className="flex flex-col gap-2 sm:flex-row">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Department name"
            className="flex-1 border border-gray-200 rounded-md px-3 py-2 text-sm"
          />
          <input
            value={newDescription}
            onChange={(e) => setNewDescription(e.target.value)}
            placeholder="Description (optional)"
            className="flex-1 border border-gray-200 rounded-md px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={busy || !newName.trim()}
            className="bg-accent text-white rounded-full px-5 py-2 text-sm font-semibold disabled:opacity-50 whitespace-nowrap"
          >
            Create
          </button>
        </form>
      </section>

      <section className="bg-white border border-gray-200 rounded-2xl p-5">
        <h2 className="text-sm font-semibold mb-3">
          Departments <span className="text-gray-400 font-normal">({departments.length})</span>
        </h2>
        <div className="flex flex-col gap-2">
          {departments.map((d) => (
            <div
              key={d.id}
              className="flex items-center gap-2 border border-gray-100 rounded-xl p-3"
            >
              {renaming[d.id] !== undefined ? (
                <>
                  <input
                    value={renaming[d.id]}
                    onChange={(e) => setRenaming((prev) => ({ ...prev, [d.id]: e.target.value }))}
                    className="flex-1 border border-gray-200 rounded-md px-2 py-1 text-sm"
                    autoFocus
                  />
                  <button
                    onClick={() => renameDepartment(d.id)}
                    className="text-xs text-accent font-medium px-2 py-1 hover:underline"
                  >
                    Save
                  </button>
                  <button
                    onClick={() =>
                      setRenaming((prev) => {
                        const next = { ...prev };
                        delete next[d.id];
                        return next;
                      })
                    }
                    className="text-xs text-gray-400 px-2 py-1 hover:underline"
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{d.name}</p>
                    <p className="text-xs text-gray-400">
                      {d.memberCount} members · {d.postCount} posts
                    </p>
                  </div>
                  <button
                    onClick={() => setRenaming((prev) => ({ ...prev, [d.id]: d.name }))}
                    className="text-xs text-gray-500 border border-gray-200 rounded-full px-3 py-1 hover:bg-gray-50"
                  >
                    Rename
                  </button>
                  <button
                    onClick={() => deleteDepartment(d.id, d.name)}
                    className="text-xs text-red-600 border border-gray-200 rounded-full px-3 py-1 hover:bg-red-50"
                  >
                    Delete
                  </button>
                </>
              )}
            </div>
          ))}
          {departments.length === 0 && (
            <p className="text-sm text-gray-400">No departments yet -- create one above.</p>
          )}
        </div>
      </section>

      <section className="bg-white border border-gray-200 rounded-2xl p-5">
        <h2 className="text-sm font-semibold mb-3">Reassign employees</h2>
        <div className="flex flex-col gap-2">
          {employees.map((emp) => (
            <div key={emp.id} className="flex items-center gap-2">
              <div className="flex-1 min-w-0">
                <p className="text-sm truncate">{emp.name}</p>
                <p className="text-xs text-gray-400 truncate">{emp.team ?? "No department"}</p>
              </div>
              <select
                value={assignments[emp.id] ?? emp.team ?? ""}
                onChange={(e) => setAssignments((prev) => ({ ...prev, [emp.id]: e.target.value }))}
                className="border border-gray-200 rounded-md px-2 py-1.5 text-sm"
              >
                <option value="">No department</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </select>
              <button
                onClick={() => reassign(emp.id)}
                disabled={busy || (assignments[emp.id] ?? emp.team ?? "") === (emp.team ?? "")}
                className="text-xs text-accent font-medium border border-gray-200 rounded-full px-3 py-1.5 hover:bg-gray-50 disabled:opacity-40 whitespace-nowrap"
              >
                Move
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
