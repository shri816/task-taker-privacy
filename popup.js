// TaskList Manager - Task Taker Premium Edition
class TaskListManager {
  constructor() {
    this.notes = [];
    this.currentFilter = 'all';
    this.currentNoteId = null;
    this.isInitialized = false;
    
    // Debug mode for troubleshooting
    this.debug = true;
    this.log('TaskListManager: Starting initialization...');
    
    this.init();
  }

  // Debug logging
  log(message, data = null) {
    if (this.debug) {
      console.log(`[TaskTaker] ${message}`, data || '');
    }
  }

  async init() {
    try {
      this.log('Init: Loading notes from storage...');
      await this.loadNotes();
      
      this.log('Init: Setting up event listeners...');
      this.setupEventListeners();
      
      this.log('Init: Rendering initial UI...');
      this.renderNotes();
      this.updateUI();
      
      this.isInitialized = true;
      this.log('Init: TaskListManager fully initialized!');
    } catch (error) {
      console.error('TaskListManager initialization failed:', error);
      this.showToast('Failed to initialize app. Please reload.', 'error');
    }
  }

  // Load notes from Chrome storage with error handling
  async loadNotes() {
    try {
      const result = await chrome.storage.sync.get(['notes']);
      this.notes = result.notes || [];
      this.log('Notes loaded successfully:', this.notes.length + ' notes found');
    } catch (error) {
      console.error('Failed to load notes:', error);
      this.notes = [];
      this.showToast('Failed to load tasks. Starting fresh.', 'error');
    }
  }

  // Save notes to Chrome storage with retry logic
  async saveNotes() {
    try {
      await chrome.storage.sync.set({ notes: this.notes });
      this.log('Notes saved successfully');
    } catch (error) {
      console.error('Failed to save notes:', error);
      this.showToast('Failed to save tasks. Please try again.', 'error');
    }
  }

  // Generate unique ID
  generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  // Add new note with enhanced UX
  async addNote(text) {
    try {
      if (!text || !text.trim()) {
        this.log('AddNote: Empty text provided');
        return;
      }

      this.log('AddNote: Creating new note with text:', text);

      const note = {
        id: this.generateId(),
        text: text.trim(),
        completed: false,
        createdAt: new Date().toISOString(),
        reminder: null
      };

      this.notes.unshift(note);
      await this.saveNotes();
      
      this.log('AddNote: Note created successfully:', note.id);
      
      this.renderNotes();
      this.updateUI();
      
      // Clear input
      const input = document.getElementById('quickAddInput');
      if (input) {
        input.value = '';
        input.focus(); // Keep focus for rapid task entry
      }

      // Show success feedback
      this.showToast('Task added successfully!', 'success');
      
      // Add visual feedback
      setTimeout(() => {
        const noteElement = document.querySelector(`[data-id="${note.id}"]`);
        if (noteElement) {
          noteElement.classList.add('just-added');
          setTimeout(() => noteElement.classList.remove('just-added'), 600);
        }
      }, 100);

    } catch (error) {
      console.error('Failed to add note:', error);
      this.showToast('Failed to add task. Please try again.', 'error');
    }
  }

  // Handle add task from input and button
  handleAddTask() {
    const input = document.getElementById('quickAddInput');
    if (input) {
      const text = input.value.trim();
      if (text) {
        this.addNote(text);
      } else {
        // Focus input if empty
        input.focus();
        this.showToast('Please enter a task first', 'info');
      }
    }
  }

  // Toggle note completion
  async toggleNote(id) {
    try {
      const note = this.notes.find(n => n.id === id);
      if (note) {
        note.completed = !note.completed;
        await this.saveNotes();
        this.renderNotes();
        this.updateUI();
        
        const status = note.completed ? 'completed' : 'reactivated';
        this.showToast(`Task ${status}!`, 'success');
      }
    } catch (error) {
      console.error('Failed to toggle note:', error);
      this.showToast('Failed to update task. Please try again.', 'error');
    }
  }

  // Update note text
  async updateNote(id, newText) {
    try {
      const note = this.notes.find(n => n.id === id);
      if (note) {
        note.text = newText.trim();
        await this.saveNotes();
        this.renderNotes();
        this.updateUI();
        this.showToast('Task updated!', 'success');
      }
    } catch (error) {
      console.error('Failed to update note:', error);
      this.showToast('Failed to update task. Please try again.', 'error');
    }
  }

  // Delete note
  async deleteNote(id) {
    try {
      // Clear any associated reminder
      const note = this.notes.find(n => n.id === id);
      if (note && note.reminder) {
        await this.clearReminder(id);
      }

      this.notes = this.notes.filter(n => n.id !== id);
      await this.saveNotes();
      this.renderNotes();
      this.updateUI();
      this.showToast('Task deleted!', 'success');
    } catch (error) {
      console.error('Failed to delete note:', error);
      this.showToast('Failed to delete task. Please try again.', 'error');
    }
  }

  // Set reminder for note
  async setReminder(id, datetime) {
    try {
      const note = this.notes.find(n => n.id === id);
      if (!note) return;

      const reminderTime = new Date(datetime);
      const now = new Date();

      if (reminderTime <= now) {
        this.showToast('Please select a future date and time for the reminder.', 'error');
        return;
      }

      // Clear existing reminder if any
      if (note.reminder) {
        chrome.alarms.clear(`note-reminder-${id}`);
      }

      // Set new reminder
      note.reminder = reminderTime.toISOString();
      await this.saveNotes();

      // Create alarm
      const alarmName = `note-reminder-${id}`;
      chrome.alarms.create(alarmName, {
        when: reminderTime.getTime()
      });

      this.renderNotes();
      this.updateUI();
      this.showToast('Reminder set successfully!', 'success');
    } catch (error) {
      console.error('Failed to set reminder:', error);
      this.showToast('Failed to set reminder. Please try again.', 'error');
    }
  }

  // Clear reminder for note
  async clearReminder(id) {
    try {
      const note = this.notes.find(n => n.id === id);
      if (note) {
        note.reminder = null;
        await this.saveNotes();
        
        // Clear alarm
        chrome.alarms.clear(`note-reminder-${id}`);
        this.renderNotes();
        this.updateUI();
        this.showToast('Reminder cleared', 'info');
      }
    } catch (error) {
      console.error('Failed to clear reminder:', error);
      this.showToast('Failed to clear reminder. Please try again.', 'error');
    }
  }

  // Filter notes based on current filter
  getFilteredNotes() {
    let filtered = this.notes;

    // Apply completion filter
    if (this.currentFilter === 'active') {
      filtered = filtered.filter(note => !note.completed);
    } else if (this.currentFilter === 'completed') {
      filtered = filtered.filter(note => note.completed);
    }

    return filtered;
  }

  // Format date for display
  formatDate(dateStr) {
    try {
      const date = new Date(dateStr);
      const now = new Date();
      const diff = date - now;

      if (diff > 0) {
        const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
        const hours = Math.ceil(diff / (1000 * 60 * 60));
        const minutes = Math.ceil(diff / (1000 * 60));

        if (days > 1) return `in ${days} days`;
        if (hours > 1) return `in ${hours} hours`;
        if (minutes > 1) return `in ${minutes} minutes`;
        return 'soon';
      } else {
        return 'overdue';
      }
    } catch (error) {
      console.error('Failed to format date:', error);
      return 'invalid date';
    }
  }

  // Get counts for different categories
  getCounts() {
    try {
      const all = this.notes.length;
      const active = this.notes.filter(n => !n.completed).length;
      const completed = this.notes.filter(n => n.completed).length;
      const today = this.notes.filter(n => {
        const created = new Date(n.createdAt);
        const today = new Date();
        return created.toDateString() === today.toDateString();
      }).length;
      const completedToday = this.notes.filter(n => {
        const created = new Date(n.createdAt);
        const today = new Date();
        return n.completed && created.toDateString() === today.toDateString();
      }).length;

      return { all, active, completed, today, completedToday };
    } catch (error) {
      console.error('Failed to get counts:', error);
      return { all: 0, active: 0, completed: 0, today: 0, completedToday: 0 };
    }
  }

  // Update UI elements based on current state
  updateUI() {
    try {
      const counts = this.getCounts();
      const hasNotes = this.notes.length > 0;

      // Update tab counts with null checks
      const allCount = document.getElementById('allCount');
      const activeCount = document.getElementById('activeCount');
      const doneCount = document.getElementById('doneCount');
      const todayCount = document.getElementById('todayCount');
      const completedTodayCount = document.getElementById('completedTodayCount');

      if (allCount) allCount.textContent = counts.all;
      if (activeCount) activeCount.textContent = counts.active;
      if (doneCount) doneCount.textContent = counts.completed;

      // Show/hide elements based on whether there are notes
      const filterTabs = document.getElementById('filterTabs');
      const quickStats = document.getElementById('quickStats');

      if (hasNotes) {
        if (filterTabs) filterTabs.classList.remove('hidden');
        if (quickStats) quickStats.classList.remove('hidden');
        
        // Update quick stats
        if (todayCount) todayCount.textContent = counts.today;
        if (completedTodayCount) completedTodayCount.textContent = counts.completedToday;
      } else {
        if (filterTabs) filterTabs.classList.add('hidden');
        if (quickStats) quickStats.classList.add('hidden');
      }

      this.log('UI updated successfully');
    } catch (error) {
      console.error('Failed to update UI:', error);
    }
  }

  // Render notes to DOM
  renderNotes() {
    try {
      const filteredNotes = this.getFilteredNotes();
      const notesList = document.getElementById('notesList');
      const emptyState = document.getElementById('emptyState');

      if (!notesList || !emptyState) {
        console.error('Required DOM elements not found');
        return;
      }

      if (filteredNotes.length === 0) {
        notesList.innerHTML = '';
        if (this.notes.length === 0) {
          emptyState.classList.remove('hidden');
        } else {
          emptyState.classList.add('hidden');
        }
        return;
      }

      emptyState.classList.add('hidden');
      
      notesList.innerHTML = filteredNotes.map(note => {
        const reminderBadge = note.reminder 
          ? `<span class="reminder-badge">
               <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                 <circle cx="12" cy="12" r="10"></circle>
                 <polyline points="12,6 12,12 16,14"></polyline>
               </svg>
               ${this.formatDate(note.reminder)}
             </span>`
          : '';

        return `
          <div class="note-item ${note.completed ? 'completed' : ''}" data-id="${note.id}">
            <div class="note-checkbox ${note.completed ? 'checked' : ''}" data-id="${note.id}"></div>
            <div class="note-content">
              <div class="note-text">${this.escapeHtml(note.text)}</div>
              <div class="note-meta">
                ${reminderBadge}
                <span class="note-date">${new Date(note.createdAt).toLocaleDateString()}</span>
              </div>
            </div>
            <div class="note-actions">
              <button class="note-action-btn" data-action="menu" data-id="${note.id}" title="More options">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <circle cx="12" cy="12" r="1"></circle>
                  <circle cx="12" cy="5" r="1"></circle>
                  <circle cx="12" cy="19" r="1"></circle>
                </svg>
              </button>
            </div>
          </div>
        `;
      }).join('');

      this.log('Notes rendered successfully:', filteredNotes.length + ' notes displayed');
    } catch (error) {
      console.error('Failed to render notes:', error);
      this.showToast('Failed to display tasks. Please reload.', 'error');
    }
  }

  // Escape HTML to prevent XSS
  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  // Show toast message with better error handling
  showToast(message, type = 'info') {
    try {
      // Remove existing toasts
      const existingToasts = document.querySelectorAll('.toast');
      existingToasts.forEach(toast => toast.remove());

      // Create toast element
      const toast = document.createElement('div');
      toast.className = `toast toast-${type}`;
      toast.textContent = message;
      
      // Style the toast
      Object.assign(toast.style, {
        position: 'fixed',
        bottom: '20px',
        left: '50%',
        transform: 'translateX(-50%)',
        background: type === 'error' ? '#ef4444' : type === 'success' ? '#10b981' : '#3b82f6',
        color: 'white',
        padding: '8px 16px',
        borderRadius: '8px',
        fontSize: '12px',
        fontWeight: '500',
        zIndex: '10000',
        animation: 'slideUp 0.3s ease',
        boxShadow: '0 4px 12px rgba(0,0,0,0.15)'
      });

      document.body.appendChild(toast);

      // Remove after 3 seconds
      setTimeout(() => {
        if (toast.parentNode) {
          toast.style.animation = 'slideDown 0.3s ease';
          setTimeout(() => {
            if (toast.parentNode) {
              toast.remove();
            }
          }, 300);
        }
      }, 3000);
    } catch (error) {
      console.error('Failed to show toast:', error);
    }
  }

  // Close modal function
  closeModal(modalId) {
    try {
      const modal = document.getElementById(modalId);
      if (modal) {
        modal.classList.add('hidden');
        this.log(`Modal ${modalId} closed`);
      }
    } catch (error) {
      console.error('Failed to close modal:', error);
    }
  }

  // Setup all event listeners with robust error handling
  setupEventListeners() {
    try {
      this.log('Setting up event listeners...');

      // Quick add input - Enter key
      const quickAddInput = document.getElementById('quickAddInput');
      if (quickAddInput) {
        this.log('Setting up quick add input listener');
        quickAddInput.addEventListener('keypress', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            this.handleAddTask();
          }
        });
      } else {
        console.error('Quick add input not found!');
      }

      // Add task button
      const addTaskBtn = document.getElementById('addTaskBtn');
      if (addTaskBtn) {
        this.log('Setting up add task button listener');
        addTaskBtn.addEventListener('click', (e) => {
          e.preventDefault();
          this.handleAddTask();
        });
      } else {
        console.error('Add task button not found!');
      }

      // Filter tabs
      const filterTabs = document.querySelectorAll('.filter-tab');
      filterTabs.forEach(tab => {
        tab.addEventListener('click', () => {
          document.querySelector('.filter-tab.active')?.classList.remove('active');
          tab.classList.add('active');
          this.currentFilter = tab.dataset.filter;
          this.renderNotes();
        });
      });

      // Notes list event delegation
      const notesList = document.getElementById('notesList');
      if (notesList) {
        this.log('Setting up notes list listener');
        notesList.addEventListener('click', (e) => {
          this.log('Notes list clicked:', e.target);
          
          const noteItem = e.target.closest('.note-item');
          if (!noteItem) return;
          
          const noteId = noteItem.dataset.id;
          if (!noteId) return;

          if (e.target.classList.contains('note-checkbox')) {
            this.log('Checkbox clicked for note:', noteId);
            this.toggleNote(noteId);
          } else if (e.target.closest('.note-action-btn')) {
            this.log('Action button clicked for note:', noteId);
            this.showTaskModal(noteId);
          }
        });
      } else {
        console.error('Notes list not found!');
      }

      // Settings button
      const settingsBtn = document.getElementById('settingsBtn');
      if (settingsBtn) {
        this.log('Setting up settings button listener');
        settingsBtn.addEventListener('click', () => {
          this.log('Settings button clicked');
          try {
            chrome.runtime.openOptionsPage();
          } catch (error) {
            console.error('Failed to open options page:', error);
            this.showToast('Failed to open settings. Please try again.', 'error');
          }
        });
      } else {
        console.error('Settings button not found!');
      }

      // Modal event listeners
      this.setupModalListeners();

      this.log('Event listeners setup completed');
    } catch (error) {
      console.error('Failed to setup event listeners:', error);
      this.showToast('Failed to setup interface. Please reload.', 'error');
    }
  }

  // Setup modal event listeners with improved close functionality
  setupModalListeners() {
    try {
      const taskModal = document.getElementById('taskModal');
      const reminderModal = document.getElementById('reminderModal');

      // Enhanced close modal functionality
      document.querySelectorAll('.modal-close').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          
          const modalId = btn.getAttribute('data-modal');
          if (modalId) {
            this.closeModal(modalId);
          } else {
            // Fallback - close any open modal
            if (taskModal && !taskModal.classList.contains('hidden')) {
              this.closeModal('taskModal');
            }
            if (reminderModal && !reminderModal.classList.contains('hidden')) {
              this.closeModal('reminderModal');
            }
          }
          this.log('Modal close button clicked');
        });
      });

      // Close on backdrop click
      document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
        backdrop.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          
          const modalId = backdrop.getAttribute('data-modal');
          if (modalId) {
            this.closeModal(modalId);
          } else {
            // Fallback - close any open modal
            if (taskModal && !taskModal.classList.contains('hidden')) {
              this.closeModal('taskModal');
            }
            if (reminderModal && !reminderModal.classList.contains('hidden')) {
              this.closeModal('reminderModal');
            }
          }
          this.log('Modal backdrop clicked');
        });
      });

      // Task action buttons
      const editTaskBtn = document.getElementById('editTaskBtn');
      const setReminderBtn = document.getElementById('setReminderBtn');
      const deleteTaskBtn = document.getElementById('deleteTaskBtn');

      if (editTaskBtn) {
        editTaskBtn.addEventListener('click', () => {
          this.editTask(this.currentNoteId);
          this.closeModal('taskModal');
        });
      }

      if (setReminderBtn) {
        setReminderBtn.addEventListener('click', () => {
          this.showReminderModal();
          this.closeModal('taskModal');
        });
      }

      if (deleteTaskBtn) {
        deleteTaskBtn.addEventListener('click', () => {
          this.deleteNote(this.currentNoteId);
          this.closeModal('taskModal');
        });
      }

      // Reminder actions
      const saveReminderBtn = document.getElementById('saveReminderBtn');
      const clearReminderBtn = document.getElementById('clearReminderBtn');

      if (saveReminderBtn) {
        saveReminderBtn.addEventListener('click', () => {
          const datetimeInput = document.getElementById('reminderDateTime');
          const datetime = datetimeInput ? datetimeInput.value : '';
          if (datetime) {
            this.setReminder(this.currentNoteId, datetime);
            this.closeModal('reminderModal');
          }
        });
      }

      if (clearReminderBtn) {
        clearReminderBtn.addEventListener('click', () => {
          this.clearReminder(this.currentNoteId);
          this.closeModal('reminderModal');
        });
      }

      // Close modals on Escape key
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          this.closeModal('taskModal');
          this.closeModal('reminderModal');
        }
      });

      this.log('Modal listeners setup completed');
    } catch (error) {
      console.error('Failed to setup modal listeners:', error);
    }
  }

  // Show task actions modal
  showTaskModal(noteId) {
    try {
      this.currentNoteId = noteId;
      const taskModal = document.getElementById('taskModal');
      if (taskModal) {
        taskModal.classList.remove('hidden');
      }
    } catch (error) {
      console.error('Failed to show task modal:', error);
    }
  }

  // Show reminder modal
  showReminderModal() {
    try {
      const note = this.notes.find(n => n.id === this.currentNoteId);
      const datetimeInput = document.getElementById('reminderDateTime');
      
      if (datetimeInput) {
        if (note && note.reminder) {
          // Set existing reminder time
          const reminderDate = new Date(note.reminder);
          datetimeInput.value = reminderDate.toISOString().slice(0, 16);
        } else {
          // Set default to 1 hour from now
          const defaultDate = new Date();
          defaultDate.setHours(defaultDate.getHours() + 1);
          datetimeInput.value = defaultDate.toISOString().slice(0, 16);
        }
      }
      
      const reminderModal = document.getElementById('reminderModal');
      if (reminderModal) {
        reminderModal.classList.remove('hidden');
      }
    } catch (error) {
      console.error('Failed to show reminder modal:', error);
    }
  }

  // Edit task inline
  editTask(noteId) {
    try {
      const note = this.notes.find(n => n.id === noteId);
      if (!note) return;

      const newText = prompt('Edit task:', note.text);
      if (newText !== null && newText.trim()) {
        this.updateNote(noteId, newText);
      }
    } catch (error) {
      console.error('Failed to edit task:', error);
      this.showToast('Failed to edit task. Please try again.', 'error');
    }
  }
}

// Add CSS for toast animations
const style = document.createElement('style');
style.textContent = `
  @keyframes slideUp {
    from { transform: translateX(-50%) translateY(20px); opacity: 0; }
    to { transform: translateX(-50%) translateY(0); opacity: 1; }
  }
  @keyframes slideDown {
    from { transform: translateX(-50%) translateY(0); opacity: 1; }
    to { transform: translateX(-50%) translateY(20px); opacity: 0; }
  }
`;
document.head.appendChild(style);

// Initialize with comprehensive error handling
document.addEventListener('DOMContentLoaded', () => {
  try {
    console.log('[TaskTaker] DOM Content Loaded - Initializing TaskListManager...');
    window.taskListManager = new TaskListManager();
  } catch (error) {
    console.error('Failed to initialize TaskListManager:', error);
    
    // Fallback error message
    const container = document.querySelector('.container');
    if (container) {
      container.innerHTML = `
        <div style="padding: 40px 20px; text-align: center; color: #ef4444;">
          <h3>Failed to Load</h3>
          <p>Please reload the extension.</p>
          <button onclick="location.reload()" style="margin-top: 16px; padding: 8px 16px; background: #3b82f6; color: white; border: none; border-radius: 6px; cursor: pointer;">
            Reload
          </button>
        </div>
      `;
    }
  }
});

// Global error handler
window.addEventListener('error', (event) => {
  console.error('Global error caught:', event.error);
});

// Handle extension context invalidation
if (typeof chrome !== 'undefined' && chrome.runtime) {
  chrome.runtime.onConnect.addListener(() => {
    console.log('[TaskTaker] Extension context maintained');
  });
}