"""Shared selection and optional paid draw rules for CN and JP support pools."""

import sqlite3


def support_pickup_options(cur: sqlite3.Cursor) -> dict[int, dict]:
    # Only the virtual SSR slots (301, 302, ...) are selectable. Some pools
    # also have a real, fixed R pickup alongside those slots.
    rows = cur.execute(
        """
        SELECT ga.gacha_id, COUNT(*), MIN(ga.odds), MAX(ga.odds),
               gd.paid_gacha_button_type
        FROM gacha_available ga
        JOIN gacha_data gd ON gd.id = ga.gacha_id
        LEFT JOIN support_card_data sc ON sc.id = ga.card_id
        WHERE ga.card_type = 2 AND ga.is_pickup = 1 AND ga.rarity = 3
          AND sc.id IS NULL
          AND ga.gacha_id IN (SELECT gacha_id FROM select_pickup WHERE card_type = 2)
        GROUP BY ga.gacha_id, gd.paid_gacha_button_type
        """
    ).fetchall()
    # Older CN data only specifies the price, purchase limit and rarity.
    cur.execute("SELECT * FROM paid_gacha_button_type")
    columns = [col[0] for col in cur.description]
    paid = {row[0]: dict(zip(columns, row)) for row in cur.fetchall()}
    options = {}
    for pool_id, slots, low, high, button in rows:
        rules = {"selectionLimit": slots}
        if low == high and low is not None:
            rules["selectedRate"] = low / 10_000
        if button in paid:
            offer = paid[button]
            rules["paidDraw"] = {
                "limit": offer["gacha_count"],
                "cost": offer["paid_num"],
                "drawCount": offer.get("draw_count", 10),
                "guaranteeRarity": offer["draw_guarantee_rarity"],
            }
        options[pool_id] = rules
    return options
