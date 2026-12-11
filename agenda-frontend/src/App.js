import React, { useState, useEffect } from 'react';
import './App.css';

const API_URL = 'http://localhost:8081';
const MAX_NAME_LENGTH = 50;

function App() {
  const [contacts, setContacts] = useState([]);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
  });

  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);

  // Preluare contacte (GET /contacte)
  const fetchContacts = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/contacte`);
      if (res.ok) {
        const data = await res.json();
        setContacts(data);
      }
    } catch (err) {
      setErrorMsg('Nu s-a putut conecta la serverul backend (localhost:8081).');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchContacts();
  }, []);

  // Validare câmpuri
  const validateForm = () => {
    const { name, email, phone } = formData;

    if (!name || name.length < 1 || name.length > MAX_NAME_LENGTH) {
      return `Numele este obligatoriu și trebuie să aibă între 1 și ${MAX_NAME_LENGTH} caractere.`;
    }

    const atParts = email.split('@');
    if (
      !email ||
      atParts.length !== 2 ||
      atParts[0].length === 0 ||
      !atParts[1].includes('.') ||
      atParts[1].startsWith('.') ||
      atParts[1].endsWith('.')
    ) {
      return 'Email invalid. Trebuie să conțină exact un @, text înainte și cel puțin un punct după.';
    }

    const phoneRegex = /^\+?\d{10}$/;
    if (!phoneRegex.test(phone)) {
      return 'Telefon invalid. Trebuie să conțină exact 10 cifre, eventual precedate de "+".';
    }

    return null;
  };

  // Adăugare contact (POST /contacte)
  const handleAddContact = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const clientError = validateForm();
    if (clientError) {
      setErrorMsg(clientError);
      return;
    }

    try {
      const res = await fetch(`${API_URL}/contacte`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      if (res.status === 201) {
        setSuccessMsg('Contact adăugat cu succes!');
        setFormData({ name: '', email: '', phone: '' });
        fetchContacts();
      } else if (res.status === 409) {
        setErrorMsg('Eroare 409: Există deja un contact cu această adresă de email!');
      } else {
        const errData = await res.json().catch(() => ({}));
        setErrorMsg(errData.error || `Eroare la adăugare (Status ${res.status}).`);
      }
    } catch (err) {
      setErrorMsg('Eroare de rețea la trimiterea datelor.');
    }
  };

  return (
    <div className="container">
      <header className="header">
        <h1>Agendă de Contacte</h1>
      </header>

      {errorMsg && <div className="alert error">{errorMsg}</div>}
      {successMsg && <div className="alert success">{successMsg}</div>}

      <div className="main-grid">
        {/* Formular Adăugare Contact (POST /contacte) */}
        <section className="card">
          <h2>Adaugă Contact Nou</h2>
          <form onSubmit={handleAddContact} className="contact-form">
            <div className="form-group">
              <label>
                Nume ({formData.name.length}/{MAX_NAME_LENGTH}):
              </label>
              <input
                type="text"
                placeholder="ex: Ana Pop"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label>Email:</label>
              <input
                type="text"
                placeholder="ex: ana@example.com"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label>Telefon (10 cifre, opțional +):</label>
              <input
                type="text"
                placeholder="ex: 0722334455 sau +0722334455"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              />
            </div>

            <button type="submit" className="btn-primary">
              Salvează Contact
            </button>
          </form>
        </section>

        {/* Lista de Contacte (GET /contacte) */}
        <section className="card">
          <h2>Lista Contacte ({contacts.length})</h2>

          {loading ? (
            <p>Se încarcă contactele...</p>
          ) : contacts.length === 0 ? (
            <p className="empty-state">Niciun contact găsit.</p>
          ) : (
            <ul className="contact-list">
              {contacts.map((contact) => (
                <li key={contact.id} className="contact-item">
                  <div className="contact-info">
                    <div className="contact-top">
                      <span className="contact-id">#{contact.id}</span>
                      <strong>{contact.name}</strong>
                    </div>
                    <div className="contact-details">
                      <span>{contact.email}</span> • <span>{contact.phone}</span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

export default App;