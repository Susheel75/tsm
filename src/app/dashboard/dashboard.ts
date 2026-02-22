import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { TaskService, Task } from '../services/task.services';
import { Route, Router } from '@angular/router';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './dashboard.html',
  styleUrls: ['./dashboard.css']
})
export class Dashboard implements OnInit {
  tasks: Task[] = [];
  newTask: Task = { title: '', description: '', completed: false };
  editingTask: Task | null = null;
  showModal = false;
  modalMessage = '';
  today: string = new Date().toISOString().split('T')[0];

  // toast state for task actions
  toastVisible = false;
  toastMessage = '';
  toastTimeout: any = null;
  toastType: 'success' | 'danger' = 'success';

  // current user
  username: string | null = null;
  userEmail: string | null = null;
  userId: string | number | null = null;

  showDeleteModal = false;
  taskToDeleteId: number | null = null;

  showLogoutModal = false;

  logoutConfirm(): void {
    this.showLogoutModal = true;
  }

  confirmLogout(): void {
    this.showLogoutModal = false;
    // clear stored username
    localStorage.removeItem('username');
    this.router.navigate(['login']);
  }

  cancelLogout(): void {
    this.showLogoutModal = false;
  }


  constructor(private taskService: TaskService, private router: Router) { }
  ngOnInit(): void {
    this.loadTasks();
    // read stored user object if present (prefer email/id for owner matching)
    try {
      const raw = localStorage.getItem('user');
      if (raw) {
        const u = JSON.parse(raw);
        this.userEmail = u?.email || u?.userEmail || null;
        this.userId = u?.id || u?._id || null;
        this.username = u?.name || u?.username || this.userEmail || localStorage.getItem('username') || 'User';
      } else {
        this.username = localStorage.getItem('username') || 'User';
      }
    } catch (e) {
      this.username = localStorage.getItem('username') || 'User';
    }
    // reload tasks filtered by user after reading identity
    this.loadTasks();
  }


  loadTasks(): void {
    // prefer email or id to ask server for owned tasks
    const ownerQuery = this.userEmail ?? (this.userId ? String(this.userId) : localStorage.getItem('username'));
    this.taskService.getAllTasks(ownerQuery ?? undefined).subscribe({
      next: (res) => {
        const all = (res.data ?? res) as any[];
        // if backend returned items already filtered by owner, use them directly
        if (ownerQuery) {
          // still filter defensively in case server didn't filter
          this.tasks = all.filter(t => this.isTaskForUser(t, ownerQuery));
        } else {
          this.tasks = all as Task[];
        }
      },
      error: (err) => console.error('Error loading tasks:', err)
    });
  }

  // determine whether a task belongs to the given username
  isTaskForUser(task: any, username: string): boolean {
    if (!task) return false;
    // common server-side fields that might identify owner
    const ownerKeys = ['owner', 'username', 'createdBy', 'user', 'userName', 'email'];
    for (const k of ownerKeys) {
      if (k in task) {
        const v = (task as any)[k];
        if (!v) continue;
        if (typeof v === 'string' && v === username) return true;
        if (typeof v === 'object') {
          if ((v.name && v.name === username) || (v.email && v.email === username)) return true;
        }
      }
    }
    // fallback: if task has no owner info, don't show it
    return false;
  }

  addTask(): void {
    // require all fields
    if (!this.newTask.title || !this.newTask.title.trim() || !this.newTask.description || !this.newTask.description.trim() || !this.newTask.dueDate) {
      this.showToast('Please fill all fields', 'danger');
      return;
    }

    // prevent past dates
  if (this.newTask.dueDate && new Date(this.newTask.dueDate) < new Date(this.today)) {
    alert("Due date must be today or in the future.");
    return;
  }

    const payload: any = { ...(this.newTask as any) };
    const ownerKey = this.userEmail ?? (this.userId ? String(this.userId) : this.username ?? localStorage.getItem('username'));
    if (ownerKey) payload.owner = ownerKey;

    this.taskService.createTask(payload).subscribe((res: any) => {
      // try to use the created object returned by the server
      const created = res?.data ?? res;
      const uname = ownerKey;
      if (created && typeof created === 'object' && !Array.isArray(created)) {
        // ensure owner is visible and belongs to current user
        const item: any = { ...created };
        if (!this.isTaskForUser(item, uname as string)) {
          // force owner so it will show up for this user view
          item.owner = uname;
        }
        // prepend to tasks so user sees it immediately
        this.tasks = [item as Task].concat(this.tasks);
      } else {
        // fallback: reload from server
        this.loadTasks();
      }

      this.newTask = { title: '', description: '', completed: false };
      // show toast instead of modal
      this.showToast('Task added successfully');
    }, (err) => {
      console.error('Create task failed', err);
      this.showToast('Failed to add task', 'danger');
    });
  }
  closeModal(): void {
    this.showModal = false;
  }

  editTask(task: Task): void {
    this.editingTask = { ...task };
  }

  updateTask(): void {
    if (!this.editingTask) return;

    // require all fields
    if (!this.editingTask.title || !this.editingTask.title.trim() || !this.editingTask.description || !this.editingTask.description.trim() || !this.editingTask.dueDate) {
      this.showToast('Please fill all fields', 'danger');
      return;
    }

    if (this.editingTask.id) {
      // prevent past dates
      if (this.editingTask.dueDate && new Date(this.editingTask.dueDate) < new Date(this.today)) {
        alert("Due date must be today or in the future.");
        return;
      }
      // Optimistic local update: update the item in-place and call API
      const idx = this.tasks.findIndex(t => t.id === this.editingTask!.id);
      const original = idx !== -1 ? { ...this.tasks[idx] } : null;

      if (idx !== -1) {
        this.tasks[idx] = { ...this.tasks[idx], ...this.editingTask } as Task;
      }

      this.taskService.updateTask(this.editingTask.id, this.editingTask).subscribe({
        next: (res: any) => {
          // prefer server-returned object if available
          const updated = res?.data ?? res;
          if (updated && typeof updated === 'object' && idx !== -1) {
            // merge returned fields to keep owner/id etc
            this.tasks[idx] = { ...this.tasks[idx], ...updated } as Task;
          }
          this.editingTask = null;
          this.showToast('Task updated successfully');
        },
        error: (err) => {
          console.error('Update failed', err);
          // revert optimistic change
          if (original && idx !== -1) this.tasks[idx] = original;
          this.showToast('Failed to update task', 'danger');
          this.editingTask = null;
        }
      });
    }
  }

  showToast(message: string, type: 'success' | 'danger' = 'success', duration = 2500) {
    if (this.toastTimeout) {
      clearTimeout(this.toastTimeout);
      this.toastTimeout = null;
    }
    this.toastMessage = message;
    this.toastType = type;
    this.toastVisible = true;
    this.toastTimeout = setTimeout(() => this.dismissToast(), duration);
  }

  dismissToast() {
    this.toastVisible = false;
    this.toastMessage = '';
    if (this.toastTimeout) {
      clearTimeout(this.toastTimeout);
      this.toastTimeout = null;
    }
  }

  deleteTask(id: number): void {
    this.taskToDeleteId = id;
    this.showDeleteModal = true;
  }

  confirmDelete(): void {
    if (this.taskToDeleteId !== null) {
      this.taskService.deleteTask(this.taskToDeleteId).subscribe(() => {
        this.loadTasks();
        this.showDeleteModal = false;
        this.taskToDeleteId = null;
        this.showToast('Task deleted successfully', 'danger');
      });
    }
  }

  cancelDelete(): void {
    this.showDeleteModal = false;
    this.taskToDeleteId = null;
  }

  markComplete(task: Task): void {
    if (!task.id) return;

    // Optimistic update: update the local task immediately so UI stays responsive
    const original = { ...task } as Task;
    try {
      // set local completed flag
      const idx = this.tasks.findIndex(t => t.id === task.id);
      if (idx !== -1) {
        this.tasks[idx] = { ...this.tasks[idx], completed: true } as Task;
      }

      // send update to server
      this.taskService.updateTask(task.id, { ...task, completed: true }).subscribe({
        next: () => {
          // success - keep optimistic state
          this.showToast('Task marked complete', 'success');
        },
        error: (err) => {
          console.error('Mark complete failed', err);
          // revert local change
          if (idx !== -1) this.tasks[idx] = original;
          this.showToast('Failed to mark complete', 'danger');
        }
      });
    } catch (e) {
      console.error('Error in markComplete', e);
    }
  }

  // Template-friendly computed properties (avoid arrow functions in templates)
  get totalTasks(): number {
    return this.tasks?.length ?? 0;
  }

  get completedCount(): number {
    return (this.tasks || []).filter(t => !!t.completed).length;
  }

  get pendingCount(): number {
    return (this.tasks || []).filter(t => !t.completed).length;
  }
}

