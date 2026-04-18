

const { createApp } = Vue;

// ----- Utilities -----

// Returns today's date as a YYYY-MM-DD string in local time.
function todayISO() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

// Generates a short unique ID for each exercise.
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// Returns a fresh empty form with sensible defaults.
function emptyForm() {
  return {
    type: 'time',
    name: '',
    date: todayISO(),
    hours: null,
    minutes: null,
    seconds: null,
    sets: null,
    reps: null,
    weight: null,
  };
}

// ----- Vue Application -----

createApp({
  data() {
    return {
      // Single source of truth: the app data array.
      exercises: [],

      // Add form state
      form: emptyForm(),
      formMessage: { kind: '', text: '' },

      // Edit state
      editingId: null,
      editForm: {
        type: 'time',
        name: '',
        date: '',
        hours: 0,
        minutes: 0,
        seconds: 0,
        sets: 0,
        reps: 0,
        weight: 0,
      },
      editError: '',

      // Delete state
      pendingDeleteId: null,
    };
  },

  computed: {
    // Reactive sorted list — newest date first, then newest created first.
    sortedExercises() {
      return [...this.exercises].sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return b.id.localeCompare(a.id);
      });
    },

    // Name of the exercise currently marked for deletion (for the modal).
    pendingDeleteName() {
      const ex = this.exercises.find((e) => e.id === this.pendingDeleteId);
      return ex ? ex.name : '';
    },
  },

  methods: {
    // ----- Formatting helpers -----

    formatDate(iso) {
      if (!iso) return '';
      const [y, m, d] = iso.split('-').map(Number);
      const date = new Date(y, m - 1, d);
      return date.toLocaleDateString(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    },

    formatDuration(h, m, s) {
      const pad = (n) => String(n).padStart(2, '0');
      if (h > 0) return `${h}:${pad(m)}:${pad(s)}`;
      return `${m}:${pad(s)}`;
    },

    // Show a transient message under the add-exercise form.
    showMessage(kind, text, ms = 1800) {
      this.formMessage = { kind, text };
      clearTimeout(this._msgTimer);
      this._msgTimer = setTimeout(() => {
        this.formMessage = { kind: '', text: '' };
      }, ms);
    },

    // ----- Add -----

    addExercise() {
      const { type, name, date } = this.form;

      if (!name || !date) {
        this.showMessage('error', 'Please enter an exercise name and date.');
        return;
      }

      const newExercise = { id: uid(), type, name, date };

      if (type === 'time') {
        const h = Number(this.form.hours) || 0;
        const m = Number(this.form.minutes) || 0;
        const s = Number(this.form.seconds) || 0;
        if (h === 0 && m === 0 && s === 0) {
          this.showMessage('error', 'Enter a duration greater than 0.');
          return;
        }
        newExercise.hours = h;
        newExercise.minutes = m;
        newExercise.seconds = s;
      } else {
        const sets = Number(this.form.sets);
        const reps = Number(this.form.reps);
        const weight = Number(this.form.weight);
        if (!sets || !reps || Number.isNaN(weight)) {
          this.showMessage('error', 'Fill in sets, reps, and weight.');
          return;
        }
        newExercise.sets = sets;
        newExercise.reps = reps;
        newExercise.weight = weight;
      }

      // Update the app data array — Vue reactively re-renders the UI.
      this.exercises.push(newExercise);

      // Reset form but keep the selected type and today's date for convenience.
      const keepType = type;
      this.form = emptyForm();
      this.form.type = keepType;

      this.showMessage('success', 'Exercise added!');
    },

    // ----- Edit -----

    openEdit(id) {
      const ex = this.exercises.find((e) => e.id === id);
      if (!ex) return;
      this.editError = '';
      this.editingId = id;
      // Copy values into edit form. Type is preserved — not editable.
      this.editForm = {
        type: ex.type,
        name: ex.name,
        date: ex.date,
        hours: ex.hours || 0,
        minutes: ex.minutes || 0,
        seconds: ex.seconds || 0,
        sets: ex.sets || 0,
        reps: ex.reps || 0,
        weight: ex.weight || 0,
      };
    },

    closeEdit() {
      this.editingId = null;
      this.editError = '';
    },

    saveEdit() {
      const idx = this.exercises.findIndex((e) => e.id === this.editingId);
      if (idx === -1) return;

      const name = this.editForm.name;
      const date = this.editForm.date;
      if (!name || !date) {
        this.editError = 'Name and date are required.';
        return;
      }

      const original = this.exercises[idx];
      const updated = { ...original, name, date };

      if (original.type === 'time') {
        const h = Number(this.editForm.hours) || 0;
        const m = Number(this.editForm.minutes) || 0;
        const s = Number(this.editForm.seconds) || 0;
        if (h === 0 && m === 0 && s === 0) {
          this.editError = 'Duration must be greater than 0.';
          return;
        }
        updated.hours = h;
        updated.minutes = m;
        updated.seconds = s;
      } else {
        const sets = Number(this.editForm.sets);
        const reps = Number(this.editForm.reps);
        const weight = Number(this.editForm.weight);
        if (!sets || !reps || Number.isNaN(weight)) {
          this.editError = 'Sets, reps, and weight are required.';
          return;
        }
        updated.sets = sets;
        updated.reps = reps;
        updated.weight = weight;
      }

      // Update the app data array by replacing the item — reactive.
      this.exercises.splice(idx, 1, updated);
      this.closeEdit();
    },

    // ----- Delete -----

    openDelete(id) {
      this.pendingDeleteId = id;
    },

    closeDelete() {
      this.pendingDeleteId = null;
    },

    confirmDelete() {
      const idx = this.exercises.findIndex((e) => e.id === this.pendingDeleteId);
      if (idx !== -1) {
        // Update the app data array — reactive.
        this.exercises.splice(idx, 1);
      }
      this.closeDelete();
    },

    // ----- Keyboard shortcuts -----

    handleKeydown(e) {
      if (e.key === 'Escape') {
        if (this.editingId) this.closeEdit();
        if (this.pendingDeleteId) this.closeDelete();
      }
    },
  },

  mounted() {
    window.addEventListener('keydown', this.handleKeydown);
  },

  beforeUnmount() {
    window.removeEventListener('keydown', this.handleKeydown);
  },
}).mount('#app');
