import { MEMBERS } from './constants';

/**
 * Generates a schedule that distributes free shifts as fairly as possible
 * across the entire period, with month-aware priority so that each person
 * gets as many free shifts per month as the math allows.
 *
 * Constraints per Friday: 6 food | 4 drink | remaining free (for 10+ people)
 *
 * Strategy — Deficit-based greedy with monthly reset:
 *   - Each person tracks a "free score" (how many free shifts they still "owe").
 *   - At the start of each new month, everyone's monthly free counter resets
 *     and those who got zero free shifts the previous month receive a priority bonus.
 *   - Each Friday:
 *       1. Sort people by (monthly_free_remaining DESC, global_free_deficit DESC)
 *       2. Top N → free (where N = total_people - 10, minimum 0)
 *       3. From remaining 10, sort by drink_deficit DESC → top 4 → drink
 *       4. Remaining 6 → food
 *
 * @param {Date[]} dates - array of Friday Date objects (local time)
 * @param {string[]} [members=MEMBERS] - membros participantes da temporada
 * @param {() => number} [random=Math.random] - gerador aleatório para testes determinísticos
 * @returns {Array<{date, food_team, drink_team, free_team}>}
 */
export const generateBalancedSchedule = (dates, members = MEMBERS, random = Math.random) => {
    const people = [...members];
    if (!dates || dates.length === 0 || people.length === 0) {
        return [];
    }
    const totalPeople = people.length;

    // Target counts per Friday: 6 food | 4 drink | remaining free (for cells with 10+ members)
    const numDrink = totalPeople >= 10 ? 4 : Math.max(1, Math.floor(totalPeople * 0.4));
    const numFood = totalPeople >= 10 ? 6 : Math.max(1, Math.floor(totalPeople * 0.6));
    const numFree = Math.max(0, totalPeople - numFood - numDrink);

    // Per-person running counters
    const totalFood = Object.fromEntries(people.map(p => [p, 0]));
    const totalDrink = Object.fromEntries(people.map(p => [p, 0]));
    const totalFree = Object.fromEntries(people.map(p => [p, 0]));

    // Per-person monthly counters (reset each month)
    const monthlyFree = Object.fromEntries(people.map(p => [p, 0]));

    // "Weeks without a free shift" — higher = higher priority
    const freeHunger = Object.fromEntries(people.map(p => [p, 0]));

    const result = [];
    let currentMonth = -1;
    let totalFridays = 0;

    for (const date of dates) {
        const localDate = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
        const month = date.getMonth();

        // Monthly reset
        if (month !== currentMonth) {
            // Give extra hunger boost to anyone who got zero free shifts last month
            // (skip on first month to avoid phantom penalties)
            if (currentMonth !== -1) {
                people.forEach(p => {
                    if (monthlyFree[p] === 0) {
                        freeHunger[p] += 3; // penalty bonus for missed month
                    }
                });
            }
            people.forEach(p => { monthlyFree[p] = 0; });
            currentMonth = month;
        }

        totalFridays++;

        // --- Determine target counts for fair global distribution ---
        // How many total free slots have been distributed so far INCLUDING this Friday?
        // Ideally each person gets (totalFridays * numFree / totalPeople) free
        // We use the deficit from that ideal to break ties.

        // --- Precompute FREE score once per person for this Friday ---
        const idealFree = totalFridays * (numFree / totalPeople);
        const freeScores = Object.fromEntries(
            people.map((p) => {
                const globalDeficit = idealFree - totalFree[p];
                return [
                    p,
                    freeHunger[p] * 10 + globalDeficit * 3 + (monthlyFree[p] === 0 ? 5 : 0) + random() * 0.5,
                ];
            })
        );

        // Sort by free priority (desc) — pick top numFree
        const sortedByFree = [...people].sort((a, b) => freeScores[b] - freeScores[a]);
        const freeTeam = sortedByFree.slice(0, numFree);
        const remaining = sortedByFree.slice(numFree);

        // --- Precompute DRINK score once per remaining person for this Friday ---
        const idealDrink = totalFridays * (numDrink / totalPeople);
        const drinkScores = Object.fromEntries(
            remaining.map((p) => {
                const globalDeficit = idealDrink - totalDrink[p];
                return [p, globalDeficit + random() * 0.5];
            })
        );

        const sortedByDrink = [...remaining].sort((a, b) => drinkScores[b] - drinkScores[a]);
        const drinkTeam = sortedByDrink.slice(0, numDrink);
        const foodTeam = sortedByDrink.slice(numDrink); // remaining (numFood)

        // --- Update counters ---
        freeTeam.forEach(p => {
            totalFree[p]++;
            monthlyFree[p]++;
            freeHunger[p] = 0; // reset hunger: person got a free shift
        });
        drinkTeam.forEach(p => {
            totalDrink[p]++;
            freeHunger[p]++; // didn't get free → hunger grows
        });
        foodTeam.forEach(p => {
            totalFood[p]++;
            freeHunger[p]++; // didn't get free → hunger grows
        });

        result.push({
            date: localDate,
            food_team: foodTeam,
            drink_team: drinkTeam,
            free_team: freeTeam,
        });
    }

    return result;
};
