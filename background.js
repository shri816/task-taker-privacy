// Background script for handling reminders and notifications
class BackgroundManager {
  constructor() {
    this.init();
  }

  init() {
    this.setupAlarmListener();
    this.setupInstallListener();
    this.setupNotificationListener();
    this.setupNotificationClickListener();
  }

  // Handle alarm triggers (reminders)
  setupAlarmListener() {
    chrome.alarms.onAlarm.addListener(async (alarm) => {
      if (alarm.name.startsWith('note-reminder-')) {
        const noteId = alarm.name.replace('note-reminder-', '');
        await this.showReminderNotification(noteId);
      }
    });
  }

  // Setup extension installation
  setupInstallListener() {
    chrome.runtime.onInstalled.addListener((details) => {
      if (details.reason === 'install') {
        this.showWelcomeNotification();
      }
    });
  }

  // Show reminder notification
  async showReminderNotification(noteId) {
    try {
      // Get the note from storage
      const result = await chrome.storage.sync.get(['notes']);
      const notes = result.notes || [];
      const note = notes.find(n => n.id === noteId);

      if (!note) return;

      // Create notification
      await chrome.notifications.create(`reminder-${noteId}`, {
        type: 'basic',
        iconUrl: 'icons/icon48.png',
        title: '⏰ Reminder',
        message: note.text,
        buttons: [
          { title: 'Mark as Done' },
          { title: 'Snooze 10min' }
        ],
        requireInteraction: true
      });

      // Clear the reminder from the note
      note.reminder = null;
      await chrome.storage.sync.set({ notes });

    } catch (error) {
      console.error('Failed to show reminder notification:', error);
    }
  }

  // Show welcome notification
  async showWelcomeNotification() {
    try {
      await chrome.notifications.create('welcome', {
        type: 'basic',
        iconUrl: 'icons/icon48.png',
        title: 'Welcome to Minimal Notes!',
        message: 'Start creating beautiful notes with smart reminders.',
        buttons: [
          { title: 'Get Started' }
        ]
      });
    } catch (error) {
      console.error('Failed to show welcome notification:', error);
    }
  }

  // Handle notification button clicks
  setupNotificationListener() {
    chrome.notifications.onButtonClicked.addListener(async (notificationId, buttonIndex) => {
      if (notificationId.startsWith('reminder-')) {
        const noteId = notificationId.replace('reminder-', '');
        
        if (buttonIndex === 0) {
          // Mark as done
          await this.markNoteAsDone(noteId);
        } else if (buttonIndex === 1) {
          // Snooze for 10 minutes
          await this.snoozeReminder(noteId, 10);
        }
        
        // Clear the notification
        chrome.notifications.clear(notificationId);
      } else if (notificationId === 'welcome') {
        // Handle welcome notification button
        chrome.notifications.clear(notificationId);
      }
    });
  }

  // Handle notification clicks (not button clicks)
  setupNotificationClickListener() {
    chrome.notifications.onClicked.addListener(async (notificationId) => {
      if (notificationId.startsWith('reminder-')) {
        // Open the extension popup when notification is clicked
        try {
          // Clear the notification
          chrome.notifications.clear(notificationId);
          
          // Try to open the popup (this may not work in all cases due to Chrome restrictions)
          chrome.action.openPopup();
        } catch (error) {
          console.log('Could not open popup automatically:', error);
        }
      } else if (notificationId === 'welcome') {
        chrome.notifications.clear(notificationId);
        chrome.action.openPopup();
      }
    });
  }

  // Mark note as completed
  async markNoteAsDone(noteId) {
    try {
      const result = await chrome.storage.sync.get(['notes']);
      const notes = result.notes || [];
      const note = notes.find(n => n.id === noteId);
      
      if (note) {
        note.completed = true;
        await chrome.storage.sync.set({ notes });
        
        // Show confirmation notification
        chrome.notifications.create(`completed-${noteId}`, {
          type: 'basic',
          iconUrl: 'icons/icon48.png',
          title: '✅ Note Completed',
          message: `"${note.text}" has been marked as done.`
        });
        
        // Auto-clear confirmation after 3 seconds
        setTimeout(() => {
          chrome.notifications.clear(`completed-${noteId}`);
        }, 3000);
      }
    } catch (error) {
      console.error('Failed to mark note as done:', error);
    }
  }

  // Snooze reminder
  async snoozeReminder(noteId, minutes) {
    try {
      const result = await chrome.storage.sync.get(['notes']);
      const notes = result.notes || [];
      const note = notes.find(n => n.id === noteId);
      
      if (note) {
        const snoozeTime = new Date();
        snoozeTime.setMinutes(snoozeTime.getMinutes() + minutes);
        
        note.reminder = snoozeTime.toISOString();
        await chrome.storage.sync.set({ notes });
        
        // Create new alarm
        chrome.alarms.create(`note-reminder-${noteId}`, {
          when: snoozeTime.getTime()
        });
        
        // Show snooze confirmation
        chrome.notifications.create(`snoozed-${noteId}`, {
          type: 'basic',
          iconUrl: 'icons/icon48.png',
          title: '⏰ Reminder Snoozed',
          message: `Reminder set for ${minutes} minutes from now.`
        });
        
        // Auto-clear confirmation after 3 seconds
        setTimeout(() => {
          chrome.notifications.clear(`snoozed-${noteId}`);
        }, 3000);
      }
    } catch (error) {
      console.error('Failed to snooze reminder:', error);
    }
  }

  // Clean up expired reminders (run periodically)
  async cleanupExpiredReminders() {
    try {
      const result = await chrome.storage.sync.get(['notes']);
      const notes = result.notes || [];
      let hasChanges = false;
      
      const now = new Date();
      
      notes.forEach(note => {
        if (note.reminder) {
          const reminderTime = new Date(note.reminder);
          // Clean up reminders that are more than 24 hours overdue
          if (reminderTime < new Date(now.getTime() - 24 * 60 * 60 * 1000)) {
            note.reminder = null;
            hasChanges = true;
          }
        }
      });
      
      if (hasChanges) {
        await chrome.storage.sync.set({ notes });
      }
    } catch (error) {
      console.error('Failed to cleanup expired reminders:', error);
    }
  }

  // Get reminder statistics
  async getReminderStats() {
    try {
      const result = await chrome.storage.sync.get(['notes']);
      const notes = result.notes || [];
      
      const now = new Date();
      const upcomingReminders = notes.filter(note => {
        if (!note.reminder) return false;
        const reminderTime = new Date(note.reminder);
        return reminderTime > now;
      });
      
      const overdueReminders = notes.filter(note => {
        if (!note.reminder) return false;
        const reminderTime = new Date(note.reminder);
        return reminderTime <= now;
      });
      
      return {
        total: notes.length,
        withReminders: notes.filter(n => n.reminder).length,
        upcoming: upcomingReminders.length,
        overdue: overdueReminders.length,
        completed: notes.filter(n => n.completed).length
      };
    } catch (error) {
      console.error('Failed to get reminder stats:', error);
      return null;
    }
  }
}

// Initialize background manager
const backgroundManager = new BackgroundManager();

// Set up periodic cleanup (every hour)
chrome.alarms.create('cleanup-reminders', {
  delayInMinutes: 60,
  periodInMinutes: 60
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'cleanup-reminders') {
    backgroundManager.cleanupExpiredReminders();
  }
});

// Handle extension startup
chrome.runtime.onStartup.addListener(() => {
  backgroundManager.cleanupExpiredReminders();
});