
import sqlite3

conn = sqlite3.connect("shopsathi.db")

cursor = conn.cursor()

cursor.execute("""
DELETE FROM products
WHERE name = 'string'
AND id NOT IN (
    SELECT product_id FROM sale_items
)
""")

conn.commit()

print("Deleted placeholder products:", cursor.rowcount)

conn.close()
