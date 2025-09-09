// Options page functionality
class OptionsManager {
  constructor() {
    this.settings = {
      enableNotifications: true,
      enableSound: true,
      defaultSnooze: 10,
      theme: 'auto',
      compactMode: false
    };
    this.init();
  }

  async init() {
    await this.loadSettings();
    this.populateForm();
    this.setupEventListeners();
  }

  // Load settings from storage
  async loadSettings() {
    try {
      const result = await chrome.storage.sync.get(['settings']);
      if (result.settings) {
        this.settings = { ...this.settings, ...result.settings };
      }
    } catch (error) {
      console.error('Failed to load settings:', error);
    }
  }

  // Save settings to storage
  async saveSettings() {
    try {
      await chrome.storage.sync.set({ settings: this.settings });
      this.showStatusMessage('Settings saved successfully!', 'success');
    } catch (error) {
      console.error('Failed to save settings:', error);
      this.showStatusMessage('Failed to save settings.', 'error');
    }
  }

  // Populate form with current settings
  populateForm() {
    document.getElementById('enableNotifications').checked = this.settings.enableNotifications;
    document.getElementById('enableSound').checked = this.settings.enableSound;
    document.getElementById('defaultSnooze').value = this.settings.defaultSnooze;
    document.getElementById('theme').value = this.settings.theme;
    document.getElementById('compactMode').checked = this.settings.compactMode;
  }

  // Setup event listeners
  setupEventListeners() {
    // Setting changes
    const settingInputs = [
      'enableNotifications',
      'enableSound',
      'defaultSnooze',
      'theme',
      'compactMode'
    ];

    settingInputs.forEach(id => {
      const element = document.getElementById(id);
      element.addEventListener('change', () => {
        if (element.type === 'checkbox') {
          this.settings[id] = element.checked;
        } else {
          this.settings[id] = element.value;
        }
        this.saveSettings();
      });
    });

    // Action buttons
    document.getElementById('exportBtn').addEventListener('click', () => {
      this.exportNotes();
    });

    document.getElementById('importBtn').addEventListener('click', () => {
      document.getElementById('importInput').click();
    });

    document.getElementById('importInput').addEventListener('change', (e) => {
      if (e.target.files.length > 0) {
        this.importNotes(e.target.files[0]);
      }
    });

    document.getElementById('clearBtn').addEventListener('click', () => {
      this.clearAllNotes();
    });
  }

  // Export notes to JSON file
  async exportNotes() {
    try {
      const result = await chrome.storage.sync.get(['notes']);
      const notes = result.notes || [];
      
      const exportData = {
        notes: notes,
        exportDate: new Date().toISOString(),
        version: '1.0.0'
      };

      const blob = new Blob([JSON.stringify(exportData, null, 2)], {
        type: 'application/json'
      });

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `notes-backup-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      
      URL.revokeObjectURL(url);
      this.showStatusMessage('Notes exported successfully!', 'success');
    } catch (error) {
      console.error('Failed to export notes:', error);
      this.showStatusMessage('Failed to export notes.', 'error');
    }
  }

  // Import notes from JSON file
  async importNotes(file) {
    try {
      const text = await file.text();
      const importData = JSON.parse(text);
      
      if (!importData.notes || !Array.isArray(importData.notes)) {
        throw new Error('Invalid file format');
      }

      const confirmed = confirm(
        `This will import ${importData.notes.length} notes. ` +
        'Existing notes will be preserved. Continue?'
      );

      if (!confirmed) return;

      // Get existing notes
      const result = await chrome.storage.sync.get(['notes']);
      const existingNotes = result.notes || [];
      
      // Merge notes (imported notes get new IDs to avoid conflicts)
      const importedNotes = importData.notes.map(note => ({
        ...note,
        id: this.generateId(),
        createdAt: note.createdAt || new Date().toISOString(),
        reminder: null // Clear reminders for safety
      }));

      const allNotes = [...existingNotes, ...importedNotes];
      await chrome.storage.sync.set({ notes: allNotes });
      
      this.showStatusMessage(
        `Successfully imported ${importedNotes.length} notes!`, 
        'success'
      );
    } catch (error) {
      console.error('Failed to import notes:', error);
      this.showStatusMessage('Failed to import notes. Please check the file format.', 'error');
    }
  }

  // Clear all notes
  async clearAllNotes() {
    const confirmed = confirm(
      'Are you sure you want to delete ALL notes? This action cannot be undone.'
    );

    if (!confirmed) return;

    const doubleConfirmed = confirm(
      'This will permanently delete all your notes and reminders. Are you absolutely sure?'
    );

    if (!doubleConfirmed) return;

    try {
      // Clear all alarms
      chrome.alarms.clearAll();
      
      // Clear notes from storage
      await chrome.storage.sync.set({ notes: [] });
      
      this.showStatusMessage('All notes have been cleared.', 'info');
    } catch (error) {
      console.error('Failed to clear notes:', error);
      this.showStatusMessage('Failed to clear notes.', 'error');
    }
  }

  // Generate unique ID
  generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  // Show status message
  showStatusMessage(message, type = 'info') {
    const statusEl = document.getElementById('statusMessage');
    statusEl.textContent = message;
    statusEl.className = `status-message ${type} show`;
    
    setTimeout(() => {
      statusEl.classList.remove('show');
    }, 3000);
  }
}

// Initialize options manager when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  new OptionsManager();
});