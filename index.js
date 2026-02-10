const express = require("express");
const cors = require("cors");
const { v4: uuid } = require("uuid");
const { authors, books, sales, withdrawals } = require("./data");

const app = express();
app.use(cors());
app.use(express.json());

// Helper functions
const getAuthorEarnings = (authorId) => {
  let total = 0;
  books
    .filter(b => b.author_id === authorId)
    .forEach(book => {
      sales
        .filter(s => s.book_id === book.id)
        .forEach(s => {
          total += s.qty * book.royalty;
        });
    });
  return total;
};

const getAuthorBalance = (authorId) => {
  const earnings = getAuthorEarnings(authorId);
  const withdrawn = withdrawals
    .filter(w => w.author_id === authorId)
    .reduce((sum, w) => sum + w.amount, 0);
  return earnings - withdrawn;
};

 // ENDPOINTS 

// 1. GET /authors
app.get("/authors", (req, res) => {
  const result = authors.map(a => ({
    id: a.id,
    name: a.name,
    total_earnings: getAuthorEarnings(a.id),
    current_balance: getAuthorBalance(a.id)
  }));
  res.json(result);
});

// 2. GET /authors/:id
app.get("/authors/:id", (req, res) => {
  const id = Number(req.params.id);
  const author = authors.find(a => a.id === id);
  if (!author) return res.status(404).json({ error: "Author not found" });

  const authorBooks = books.filter(b => b.author_id === id).map(b => {
    const sold = sales
      .filter(s => s.book_id === b.id)
      .reduce((sum, s) => sum + s.qty, 0);

    return {
      id: b.id,
      title: b.title,
      royalty_per_sale: b.royalty,
      total_sold: sold,
      total_royalty: sold * b.royalty
    };
  });

  res.json({
    id: author.id,
    name: author.name,
    email: author.email,
    total_books: authorBooks.length,
    total_earnings: getAuthorEarnings(id),
    current_balance: getAuthorBalance(id),
    books: authorBooks
  });
});

// 3. GET /authors/:id/sales
app.get("/authors/:id/sales", (req, res) => {
  const id = Number(req.params.id);
  const authorBooks = books.filter(b => b.author_id === id).map(b => b.id);

  const result = sales
    .filter(s => authorBooks.includes(s.book_id))
    .map(s => {
      const book = books.find(b => b.id === s.book_id);
      return {
        book_title: book.title,
        quantity: s.qty,
        royalty_earned: s.qty * book.royalty,
        sale_date: s.date
      };
    })
    .sort((a, b) => new Date(b.sale_date) - new Date(a.sale_date));

  res.json(result);
});

// 4. POST /withdrawals
app.post("/withdrawals", (req, res) => {
  const { author_id, amount } = req.body;
  const author = authors.find(a => a.id === author_id);
  if (!author) return res.status(404).json({ error: "Author not found" });
  if (amount < 500) return res.status(400).json({ error: "Minimum withdrawal is ₹500" });

  const balance = getAuthorBalance(author_id);
  if (amount > balance) return res.status(400).json({ error: "Insufficient balance" });

  const withdrawal = {
    id: uuid(),
    author_id,
    amount,
    status: "pending",
    created_at: new Date().toISOString()
  };

  withdrawals.push(withdrawal);

  res.status(201).json({
    ...withdrawal,
    new_balance: balance - amount
  });
});

// 5. GET /authors/:id/withdrawals
app.get("/authors/:id/withdrawals", (req, res) => {
  const id = Number(req.params.id);
  const result = withdrawals
    .filter(w => w.author_id === id)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

  res.json(result);
});

   // START SERVER 
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log("Server running on port", PORT);
});
