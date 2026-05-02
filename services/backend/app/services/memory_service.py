from __future__ import annotations

from typing import Any

from app.db.database import Database, from_json, to_json
from app.services.ids import new_id, now_iso


class MemoryService:
    def __init__(self, db: Database):
        self.db = db

    def remember(self, project_id: str, memory_type: str, content: str, conversation_id: str | None = None, metadata: dict[str, Any] | None = None) -> dict[str, Any]:
        now = now_iso()
        memory = {
            "id": new_id("memory"),
            "projectId": project_id,
            "conversationId": conversation_id,
            "type": memory_type,
            "content": content,
            "metadata": metadata or {},
            "createdAt": now,
            "updatedAt": now,
        }
        self.db.execute(
            """
            INSERT INTO memories (id, project_id, conversation_id, type, content, metadata_json, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (memory["id"], project_id, conversation_id, memory_type, content, to_json(memory["metadata"]), now, now),
        )
        return memory

    def list_memories(self, project_id: str, conversation_id: str | None = None) -> list[dict[str, Any]]:
        if conversation_id:
            rows = self.db.fetchall(
                "SELECT * FROM memories WHERE project_id = ? AND (conversation_id = ? OR conversation_id IS NULL) ORDER BY created_at ASC",
                (project_id, conversation_id),
            )
        else:
            rows = self.db.fetchall("SELECT * FROM memories WHERE project_id = ? ORDER BY created_at ASC", (project_id,))
        return [
            {
                "id": row["id"],
                "projectId": row["project_id"],
                "conversationId": row["conversation_id"],
                "type": row["type"],
                "content": row["content"],
                "metadata": from_json(row["metadata_json"], {}),
                "createdAt": row["created_at"],
                "updatedAt": row["updated_at"],
            }
            for row in rows
        ]
