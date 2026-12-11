# Requirements Document

## Introduction

The Expense & Budget Visualizer is a mobile-friendly single-page web application that lets users track daily spending. It runs entirely in the browser using HTML, CSS, and vanilla JavaScript, with no backend server. All data persists in Local Storage so records survive page reloads. The currency throughout the app is Indonesian Rupiah (Rp), formatted with dot-separated thousands (e.g., Rp 15.000).

The app has five MVP features (input form, transaction list, total balance, visual chart, and Local Storage persistence) and three optional enhancements (sort, spending limit, and dark/light mode). The final file structure is exactly `index.html`, `css/style.css`, and `js/script.js`.

## Glossary

| Term | Definition |
|---|---|
| **System** | The Expense & Budget Visualizer single-page web application |
| **Transaction** | A single spending record consisting of an item name, a positive amount in Rupiah, and a category |
| **Category** | One of three fixed spending labels: Food, Transport, or Fun |
| **Total Balance** | The running sum of all transaction amounts currently stored |
| **Spending Limit** | An optional user-defined maximum total spending amount saved in Local Storage |
| **Local Storage** | The browser's `localStorage` API used for all client-side persistence |
| **Chart** | A Chart.js pie chart rendered on a `<canvas>` element showing spending distribution by category |
| **render()** | A single JavaScript function that refreshes the transaction list, total balance, and chart together |
| **Rupiah Format** | Currency display format: `Rp` prefix followed by the integer amount with dots as thousands separators (e.g., Rp 15.000) |
| **Dark Mode** | A colour scheme with a dark background and light text |
| **Light Mode** | A colour scheme with a light background and dark text (default) |
| **CDN** | Content Delivery Network; Chart.js must be loaded from a CDN, not as a local file |

## Requirements

### Requirement 1: Transaction Input Form

**User Story:** As a user, I want to record a new expense with a name, amount, and category so that my transaction list and balance stay up to date.

#### Acceptance Criteria

1.1 THE System SHALL render a form containing an Item Name text field, an Amount number field, and a Category selector with the options Food, Transport, and Fun.

1.2 WHEN the user submits the form with any field empty, THE System SHALL display a validation error message and SHALL NOT add a transaction.

1.3 WHEN the user submits the form with a non-positive or non-numeric value in the Amount field, THE System SHALL display a validation error message and SHALL NOT add a transaction.

1.4 WHEN the user submits the form with all fields valid, THE System SHALL add a new Transaction to the stored list and SHALL invoke render() to refresh the UI.

1.5 WHEN a transaction is successfully added, THE System SHALL clear all form fields so the form is ready for the next entry.

---

### Requirement 2: Transaction List

**User Story:** As a user, I want to see all my recorded transactions in a scrollable list so that I can review and delete individual entries.

#### Acceptance Criteria

2.1 THE System SHALL display a scrollable list of all Transactions, showing the item name, Rupiah-formatted amount, and category for each entry.

2.2 THE System SHALL render a delete button for every transaction in the list.

2.3 WHEN the user clicks a transaction's delete button, THE System SHALL remove that transaction from storage and SHALL invoke render() to refresh the UI.

2.4 WHILE the transaction list is empty, THE System SHALL display an empty-state message indicating that no transactions have been recorded.

---

### Requirement 3: Total Balance

**User Story:** As a user, I want to see my current total spending prominently displayed so that I can monitor my overall expenditure at a glance.

#### Acceptance Criteria

3.1 THE System SHALL display the Total Balance in Rupiah Format at the top of the page.

3.2 WHEN a transaction is added or deleted, THE System SHALL recalculate and display the updated Total Balance without requiring a page reload.

---

### Requirement 4: Visual Pie Chart

**User Story:** As a user, I want a visual pie chart of my spending by category so that I can quickly understand where my money is going.

#### Acceptance Criteria

4.1 THE System SHALL load Chart.js via CDN and render a pie chart on a `<canvas>` element showing each category's share of Total Balance.

4.2 WHEN a transaction is added or deleted, THE System SHALL update the pie chart to reflect the current category distribution.

4.3 WHILE no transactions exist, THE System SHALL display a placeholder message or a neutral chart state instead of an empty or broken chart.

4.4 THE System SHALL assign a distinct, consistent colour to each of the three categories (Food, Transport, Fun) in the pie chart.

---

### Requirement 5: Local Storage Persistence

**User Story:** As a user, I want my transaction data to be saved automatically so that it is restored when I reload or revisit the page.

#### Acceptance Criteria

5.1 WHEN a transaction is added or deleted, THE System SHALL write the updated transaction list to Local Storage.

5.2 WHEN the page loads, THE System SHALL read all transactions from Local Storage and invoke render() to restore the full UI state.

5.3 WHILE Local Storage is empty or contains no prior data, THE System SHALL initialise with an empty transaction list.

---

### Requirement 6: Sort Transactions (Optional)

**User Story:** As a user, I want to sort my transaction list by amount or category so that I can find and compare entries more easily.

#### Acceptance Criteria

6.1 WHERE sorting is enabled, THE System SHALL provide controls to sort transactions by Amount (ascending or descending) or by Category (alphabetical).

6.2 WHEN the user changes the sort selection, THE System SHALL re-render the transaction list in the chosen order without modifying the stored data.

6.3 WHILE no sort option is selected, THE System SHALL display transactions in insertion order.

---

### Requirement 7: Spending Limit (Optional)

**User Story:** As a user, I want to set a maximum budget so that I receive a visual warning when my total spending exceeds it.

#### Acceptance Criteria

7.1 WHERE a Spending Limit is configured, THE System SHALL provide an input that lets the user set and save the limit to Local Storage.

7.2 WHEN the Total Balance exceeds the Spending Limit, THE System SHALL highlight the total balance display and show a warning message.

7.3 WHEN the Total Balance is at or below the Spending Limit, THE System SHALL display the total balance normally without any warning styling.

7.4 WHEN the page loads, THE System SHALL restore the saved Spending Limit from Local Storage and apply the warning check immediately.

7.5 WHEN the user updates the Spending Limit, THE System SHALL save the new value to Local Storage and re-evaluate the warning state.

---

### Requirement 8: Dark / Light Mode Toggle (Optional)

**User Story:** As a user, I want to switch between dark and light colour schemes so that the app suits my preference or environment, and my choice is remembered.

#### Acceptance Criteria

8.1 WHERE a theme toggle is provided, THE System SHALL render a button or switch that toggles between Dark Mode and Light Mode.

8.2 WHEN the user activates the toggle, THE System SHALL apply the selected theme to all UI elements immediately without a page reload.

8.3 WHEN the page loads, THE System SHALL read the saved theme preference from Local Storage and apply it before first render.

8.4 WHEN the user toggles the theme, THE System SHALL save the new preference to Local Storage so it persists across sessions.
