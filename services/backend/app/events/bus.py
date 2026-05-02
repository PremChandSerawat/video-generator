from __future__ import annotations

from collections.abc import Callable
from queue import Queue
from typing import Any

Event = dict[str, Any]
EventHandler = Callable[[Event], None]


class EventBus:
    def __init__(self) -> None:
        self._handlers: set[EventHandler] = set()
        self._queue: Queue[Event] = Queue()

    def publish(self, event: Event) -> None:
        self._queue.put(event)
        for handler in list(self._handlers):
            handler(event)

    def subscribe(self, handler: EventHandler) -> Callable[[], None]:
        self._handlers.add(handler)

        def unsubscribe() -> None:
            self._handlers.discard(handler)

        return unsubscribe

    def next_event(self, timeout: float | None = None) -> Event:
        return self._queue.get(timeout=timeout)
