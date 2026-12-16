"""PGlite socket compatibility for Hindsight 1.3.2.

Keep Hindsight's storage engine, replace only binary COPY with parameterized INSERT.
The single PGlite connection is shared serially across retrieval operations.
"""

import re
from hindsight_api.main import main
from hindsight_api.engine.db.postgresql import PostgresConnection


async def insert_records(self, table_name, *, records, columns, timeout=None):
    if not all(
        re.fullmatch(r"[A-Za-z_][A-Za-z0-9_]*", name) for name in (table_name, *columns)
    ):
        raise ValueError("Invalid table or column")
    params = ",".join("$" + str(i + 1) for i in range(len(columns)))
    statement = f"INSERT INTO {table_name} ({','.join(columns)}) VALUES ({params})"
    for record in records:
        await self._conn.execute(statement, *record, timeout=timeout)


PostgresConnection.copy_records_to_table = insert_records
main()
