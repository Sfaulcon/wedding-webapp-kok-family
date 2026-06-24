# Google Sheets Setup

Add these tabs to your wedding spreadsheet. Names must match exactly.

---

## Invites

| invite_token | group_name |
|--------------|------------|
| abc123       | The Smith Family |

---

## Guests

| guest_id | invite_token | full_name | invited_wedding | invited_braai | accomodation_required |
|----------|--------------|-----------|-----------------|---------------|------------------------|
| g001     | abc123       | John Doe  | TRUE            | TRUE          | FALSE                  |

- **accomodation_required**: TRUE = has venue accommodation, FALSE = needs to arrange own

---

## Venue_Payments

Venue accommodation and payment tracking. One row per guest with venue accommodation.

| guest_id | invite_token | full_name | cottage_number | amount_owed | payment_received |
|----------|--------------|-----------|----------------|-------------|------------------|
| g001     | abc123       | John Doe  | 5              | 1500        | FALSE            |

- **cottage_number**: Cottage/room number at venue
- **amount_owed**: Amount in ZAR the guest owes
- **payment_received**: Checkbox – check when the couple has received payment. Guests see "Payment received" or "Payment pending" on the webapp.

---

## Site_Settings

Site-wide settings as **column headers in row 1**, with values in **row 2**.

| venue_name | venue_address | maps_url | wedding_time | rsvp_deadline | welcome_message | accomodation_payment_deadline |
|------------|---------------|----------|--------------|---------------|-----------------|-------------------------------|
| Dwarsberg Trout Hideaway | Dwarsberg Farm | https://maps.google.com/... | 14:30 | 2026-11-01 | We're so excited to celebrate with you… | 2026-10-01 |

- **venue_name** / **venue_address** / **maps_url**: Welcome block at top of site (with embedded map)
- **wedding_time**: Shown next to the wedding date in the header (e.g. `12 December 2026 · 14:30`)
- **rsvp_deadline**: Header, under “Kindly Respond”, and used to lock RSVPs after that date
- **welcome_message**: Welcome text near the top of the invite page
- **accomodation_payment_deadline**: “Payment due by …” for guests with onsite venue accommodation

---

## Braai_Details

Braai event info shown to guests invited to the braai (`invited_braai = TRUE`). Column headers in row 1, values in row 2.

| date | time | location | notes |
|------|------|----------|-------|
| 13 December 2026 | 12:00 | Dwarsberg Farm | Casual dress, bring swimwear |

---

## Bank_Info

Banking details for gift contributions and venue payments. Shown at the bottom of the Additional Information block and in the RSVP payment section.

| Item             | Value        |
|------------------|--------------|
| bank_name        | FNB          |
| account_holder   | John Doe     |
| account_type     | Savings      |
| account_number   | 1234567890   |
| branch_code      | 250655       |

- **Item**: Exact name (bank_name, account_holder, account_type, account_number, branch_code)
- **Value**: The detail to display

---

## Food_Options

Menu options grouped by course. Shown in the Food lightbox under Starters, Main course, Desserts.

| Course  | Option             |
|---------|--------------------|
| Starter | Soup of the day    |
| Starter | Seasonal salad     |
| Main    | Chicken            |
| Main    | Beef               |
| Main    | Vegetarian option  |
| Dessert | Chocolate cake     |
| Dessert | Fruit salad        |

- **Course**: Starter, Main, or Dessert (spelling must match)
- **Option**: Name of the dish

---

## Story

Your couple story timeline. Each row is one point on the winding timeline.

| Order | Date | Title           | Description                    |
|-------|------|-----------------|--------------------------------|
| 1     | 2020 | How We Met      | We met at...                   |
| 2     | 2021 | First Adventure | Our first trip together...     |
| 3     | 2023 | The Proposal    | He proposed on...              |
| 4     | 2026 | Our Wedding Day | The beginning of forever.      |

- **Order**: Number for display order (1, 2, 3...)
- **Date**: Year or label (e.g. "2020")
- **Title**: Short title
- **Description**: Full story text (shown in lightbox when clicked)

---

## Service_Program

Wedding day schedule shown in the Service Program popup (vertical timeline).

| order_num | time  | title              | notes                          |
|-----------|-------|--------------------|--------------------------------|
| 1         | 14:00 | Guest arrival      | Please be seated by 14:15      |
| 2         | 14:30 | Ceremony begins    |                                |
| 3         | 15:30 | Canapés & photos   | Drinks served on the lawn      |

- **order_num**: Display order (lowest first, highest last)
- **time**: Time label (e.g. "14:00" or "2:30 PM")
- **title**: Event title
- **notes**: Optional extra detail

---

## Additional_Information

Bullet list shown on the invite page (dress code, gifts, parking, etc.).

| id | title      | note                                              |
|----|------------|---------------------------------------------------|
| 1  | Dress code | Summer formal — ties optional, no baby blue       |
| 2  | Gifts      | Your presence is the greatest gift...             |

- **id**: Display order (lowest first)
- **title**: Bullet heading
- **note**: Detail text shown after the title
