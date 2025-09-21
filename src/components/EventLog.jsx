import React, { useEffect, useRef } from 'react';

const EventLog = ({ events }) => {
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [events]);

  return (
    <div className="event-log">
      <h3>Registro de Eventos</h3>
      <div className="event-list">
        {events.map((event, index) => (
          <p key={index} className="event-message">
            <span className="event-timestamp">[{new Date(event.timestamp).toLocaleTimeString()}]</span> {event.message}
          </p>
        ))}
        <div ref={messagesEndRef} />
      </div>
    </div>
  );
};

export default EventLog;