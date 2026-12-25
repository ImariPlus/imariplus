# Imari+ Journal

What I decided, why, and what I learned. Newest entries go at the top.

**Rules for myself**

- Write a few lines whenever I make a decision, not every time I code.
- Always write the *why*. That's the part I'll forget.
- Say honestly who did what, including AI help.
- No patient names, passwords or keys in here.

> The first entries were drafted by Claude (AI) on 25 December 2026, from the git history and our work together. Lines marked ✏️ are for me to fill in. I should rewrite the rest in my own words, then delete this note.

---

## Why I started Imari+

*In my own words, 25 December 2026:*

> I started Imari+ because I worked at a clinic and it took them a while to pay us every month, and the reason they gave us was that "money ran out". It was a clinic that had actual income coming in every day, like 300k in real cash, and millions in insurance money that would be paid out every month.
>
> I know that small clinics in Rwanda have an issue of private insurance companies taking a long while to pay them, and I understand there isn't much the clinics can do about it. But if they can proactively save a chunk of their daily income, it is possible that paying their employees at the end of every month wouldn't be so hard.

**The idea to test:** if a clinic sets aside part of its daily income for salaries, can it pay its staff on time even when insurance pays late?

---

## Copy this for a new entry

```markdown
### YYYY-MM-DD: Short title

**What I decided or did:**
**Why:**
**What else I considered:**
**What I learned:**
**Help I had (people, AI, tutorials):**
```

---

## December 2026: Coming back to it

I hadn't committed anything since August, and I didn't remember much of the project when I opened it again.

**Help I had:** Claude wrote most of the code in this round. I chose what to work on, made the decisions marked "My decision", and approved the work before it was saved.

### 2026-12-25: The app now says how much to save each day

**My decision:** show the daily amount to put aside for salaries on the dashboard and the payroll page.

**Why:** it's the reason I started Imari+, but the number was calculated in the backend and never shown.

**How it works:** what's still owed at the start of the day, divided by the days left in the month, counting today. Saving during the day counts towards the target.

**Saving for everyone:** one amount is shared across all unpaid salaries, in proportion to what each person needs today. If there is only part of the money, everyone still gets a share.

**Fixing mistakes:** money can be taken back out, but only with a reason. The original saving stays in the timeline, so nothing is quietly erased. The reasons might also show why salary money runs out.

**Its limit:** saving only fixes a timing problem. If the clinic doesn't have enough left after expenses, the app warns that salaries may fall short.

**Help I had:** Claude wrote the code.

**What I learned:** ✏️

### 2026-12-25: Imari+ will be my final project

**My decision:** use Imari+ as my final project at the end of my BBIT degree at University of Kigali.

**Why:** ✏️

**To find out:**

- [ ] Can I build on something I started before my final year?
- [ ] What are the rules on AI help, and how do I declare it?
- [ ] What does a past project look like?

### 2026-12-22: Commission is paid on the price after discounts

**My decision:** if a visit costs 10,000 RWF with a 500 RWF discount, a clinician on 30% earns 2,850 RWF, not 3,000.

**The other option:** keep using the full price, which is how the code worked before.

**Why I chose this:** ✏️

**To check:** is this how real clinics agree it with their doctors?

### 2026-12-22: The timeline can't be edited

**My decision:** lock the timeline so it's read-only. Finance and admin can add notes, but nobody can change or delete an entry.

**Why it matters:** a record of what happened is only useful if nobody can quietly change it. When a payment is corrected, the timeline keeps both the old and new values.

**In my own words:** ✏️

### 2026-12-22: Cashiers only see their own work

**My decision:** close the privacy gaps in the cashier and finance views.

**What changed:** cashiers see only their own payments and activity. They can't see expenses, payroll or what clinicians earn.

**What I learned:** ✏️ (hint: why isn't it enough to hide a button on the screen?)

### 2026-12-22: The report was counting advances twice

**The problem:** if someone earned 3,000 and took a 1,000 advance, the report subtracted 4,000: the advance as an expense, plus the full salary.

**The fix:** subtract only the part of the salary that hasn't already been paid as an advance.

**Still not solved:** if someone is on payroll and their salary is also recorded as an expense, it can be counted twice. The app shows a warning, because it can't tell whether they're the same payment.

**What I learned:** ✏️

### 2026-12-22: Removing an employee doesn't delete them

**What was built:** when someone leaves, they're hidden instead of deleted, and they can be restored.

**Why:** deleting them would break past payrolls and reports.

**What I learned:** ✏️

---

## September 2025 to August 2026: The first version

These dates come from my commits. The reasons have to come from me.

| When | What I did |
|---|---|
| 29 Sep 2025 | First commit |
| Late Dec 2025 | Set up the project, added the backend, and took translations out after they caused problems |
| Jan 2026 | Users, login, transactions, clinicians, expenses and payroll in the backend, then the first dashboard and transaction form |
| Feb 2026 | Fixed login typing problems, built the dashboard figures and daily timeline |
| Mar 2026 | Improved the timeline, started the payroll and expenses modules |
| Aug 2026 | Expenses, user management, clinical staff, settings, roles, reports with AI insights, and payroll based on employees |

### Questions to answer while I still remember

- Who did I picture using it? ✏️
- Why did I switch the AI insights from Claude to Gemini (9 Aug 2026)? ✏️
- Why did I change payroll to be based on employees (14 Aug 2026)? ✏️
- What was the hardest part? On 2 Jan 2026 I wrote that I still couldn't work out why the user routes weren't working, and by 7 Jan it was solved. What was wrong? ✏️
- What help did I use back then (people, AI, tutorials)? ✏️

---

## Ideas and open questions

- Track insurance money: what each company owes, since when, and when it pays. The app only has cash, mobile money and bank payments today
- How many days late do clinics really pay their staff, and how late does insurance pay them? ✏️
- Take the test database out of GitHub before any real data goes in
- Backups
- Permanent automated tests, starting with the money calculations
- Make it work on phones
- Move from SQLite to PostgreSQL
- French, Kinyarwanda and Swahili (this was in my first plan)
- Talk to a real clinic: how do they track money today, and what goes wrong? ✏️
