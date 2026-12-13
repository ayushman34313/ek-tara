/**
 * Reusable Interactive Multi-Date Availability Calendar Component
 * Highlights selected dates in rose pink and supports updating availability across upcoming weeks.
 */
class EkTaraCalendar {
  constructor(container, options = {}) {
    this.container = container;
    this.selected = new Set(Array.isArray(options.initialDates) ? options.initialDates : []);
    this.onChange = typeof options.onChange === 'function' ? options.onChange : () => {};

    const now = new Date();
    this.todayStr = this.toIsoDate(now);
    this.viewYear = now.getFullYear();
    this.viewMonth = now.getMonth();

    // Limit selection to today through +90 days
    const maxD = new Date(now);
    maxD.setDate(maxD.getDate() + 90);
    this.maxDateStr = this.toIsoDate(maxD);

    this.render();
  }

  toIsoDate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  getSelectedDates() {
    return Array.from(this.selected).sort();
  }

  setSelectedDates(dates) {
    this.selected = new Set(Array.isArray(dates) ? dates : []);
    this.render();
    this.onChange(this.getSelectedDates());
  }

  toggleDate(dateStr) {
    if (this.selected.has(dateStr)) {
      this.selected.delete(dateStr);
    } else {
      this.selected.add(dateStr);
    }
    this.render();
    this.onChange(this.getSelectedDates());
  }

  formatNiceDate(dateStr) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  }

  render() {
    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];
    const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const firstDay = new Date(this.viewYear, this.viewMonth, 1).getDay();
    const daysInMonth = new Date(this.viewYear, this.viewMonth + 1, 0).getDate();

    const selectedSorted = this.getSelectedDates();

    let dayButtonsHtml = '';
    for (let i = 0; i < firstDay; i += 1) {
      dayButtonsHtml += '<div></div>';
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
      const dateStr = `${this.viewYear}-${String(this.viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const isPast = dateStr < this.todayStr;
      const isTooFar = dateStr > this.maxDateStr;
      const isSelected = this.selected.has(dateStr);
      const disabled = isPast || isTooFar ? 'disabled' : '';
      const cls = isSelected ? 'cal-day selected' : 'cal-day';
      dayButtonsHtml += `<button type="button" class="${cls}" data-date="${dateStr}" ${disabled}>${day}</button>`;
    }

    const chipsHtml = selectedSorted.length === 0
      ? '<span style="font-size:0.84rem;color:var(--dark-rose-muted);">No dates selected yet — tap any upcoming days you\'re free!</span>'
      : selectedSorted.map((d) => `
          <span class="date-chip">
            ${this.formatNiceDate(d)}
            <button type="button" data-remove-date="${d}" aria-label="Remove ${d}">&times;</button>
          </span>
        `).join('');

    this.container.innerHTML = `
      <div class="calendar-shell">
        <div class="calendar-header">
          <button type="button" class="cal-nav-btn" data-cal-prev aria-label="Previous month">&lsaquo;</button>
          <h4>${monthNames[this.viewMonth]} ${this.viewYear}</h4>
          <button type="button" class="cal-nav-btn" data-cal-next aria-label="Next month">&rsaquo;</button>
        </div>
        <div class="calendar-weekdays">
          ${weekdays.map((w) => `<div>${w}</div>`).join('')}
        </div>
        <div class="calendar-days">
          ${dayButtonsHtml}
        </div>
        <div class="selected-chips">
          ${chipsHtml}
        </div>
      </div>
    `;

    this.container.querySelector('[data-cal-prev]').addEventListener('click', () => {
      this.viewMonth -= 1;
      if (this.viewMonth < 0) {
        this.viewMonth = 11;
        this.viewYear -= 1;
      }
      this.render();
    });

    this.container.querySelector('[data-cal-next]').addEventListener('click', () => {
      this.viewMonth += 1;
      if (this.viewMonth > 11) {
        this.viewMonth = 0;
        this.viewYear += 1;
      }
      this.render();
    });

    this.container.querySelectorAll('[data-date]').forEach((btn) => {
      btn.addEventListener('click', () => this.toggleDate(btn.dataset.date));
    });

    this.container.querySelectorAll('[data-remove-date]').forEach((btn) => {
      btn.addEventListener('click', () => this.toggleDate(btn.dataset.removeDate));
    });
  }
}

window.EkTaraCalendar = EkTaraCalendar;
