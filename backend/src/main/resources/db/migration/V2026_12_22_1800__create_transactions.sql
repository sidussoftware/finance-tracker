-- Income and expenses. A transaction has no type of its own: it is the type of its category.
CREATE TABLE categories (
    id          uuid        PRIMARY KEY,
    name        text        NOT NULL,
    type        text        NOT NULL,
    created_at  timestamptz NOT NULL DEFAULT now(),
    updated_at  timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT ck_categories_name CHECK (char_length(name) BETWEEN 1 AND 50),
    CONSTRAINT ck_categories_type CHECK (type IN ('INCOME', 'EXPENSE'))
);

CREATE UNIQUE INDEX uq_categories_type_name ON categories (type, lower(name));

CREATE TABLE tags (
    id          uuid        PRIMARY KEY,
    name        text        NOT NULL,
    created_at  timestamptz NOT NULL DEFAULT now(),
    updated_at  timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT ck_tags_name CHECK (char_length(name) BETWEEN 1 AND 50)
);

CREATE UNIQUE INDEX uq_tags_name ON tags (lower(name));

CREATE TABLE transactions (
    id           uuid          PRIMARY KEY,
    booking_date date          NOT NULL,
    amount       numeric(19,4) NOT NULL,
    currency     char(3)       NOT NULL,
    category_id  uuid          NOT NULL,
    note         text,
    version      bigint        NOT NULL DEFAULT 0,
    created_at   timestamptz   NOT NULL DEFAULT now(),
    updated_at   timestamptz   NOT NULL DEFAULT now(),
    CONSTRAINT fk_transactions_category_id FOREIGN KEY (category_id)
        REFERENCES categories (id) ON DELETE RESTRICT,
    CONSTRAINT ck_transactions_amount CHECK (amount > 0),
    CONSTRAINT ck_transactions_currency CHECK (currency ~ '^[A-Z]{3}$'),
    CONSTRAINT ck_transactions_note CHECK (char_length(note) <= 500)
);

CREATE INDEX ix_transactions_category_id ON transactions (category_id);
CREATE INDEX ix_transactions_booking_date ON transactions (booking_date);

-- A pure link table: no id or timestamps of its own (design: deviation from standard 08).
CREATE TABLE transaction_tags (
    transaction_id uuid NOT NULL,
    tag_id         uuid NOT NULL,
    CONSTRAINT pk_transaction_tags PRIMARY KEY (transaction_id, tag_id),
    CONSTRAINT fk_transaction_tags_transaction_id FOREIGN KEY (transaction_id)
        REFERENCES transactions (id) ON DELETE CASCADE,
    CONSTRAINT fk_transaction_tags_tag_id FOREIGN KEY (tag_id)
        REFERENCES tags (id) ON DELETE CASCADE
);

CREATE INDEX ix_transaction_tags_tag_id ON transaction_tags (tag_id);

-- The owner's initial categories: real data, not samples.
INSERT INTO categories (id, type, name) VALUES
    ('019b5000-0000-7000-8000-000000000001', 'EXPENSE', 'Casa'),
    ('019b5000-0000-7000-8000-000000000002', 'EXPENSE', 'Spesa'),
    ('019b5000-0000-7000-8000-000000000003', 'EXPENSE', 'Trasporti'),
    ('019b5000-0000-7000-8000-000000000004', 'EXPENSE', 'Salute'),
    ('019b5000-0000-7000-8000-000000000005', 'EXPENSE', 'Assicurazioni'),
    ('019b5000-0000-7000-8000-000000000006', 'EXPENSE', 'Tasse'),
    ('019b5000-0000-7000-8000-000000000007', 'EXPENSE', 'Svago'),
    ('019b5000-0000-7000-8000-000000000008', 'EXPENSE', 'Viaggi'),
    ('019b5000-0000-7000-8000-000000000009', 'EXPENSE', 'Abbigliamento'),
    ('019b5000-0000-7000-8000-000000000010', 'EXPENSE', 'Regali'),
    ('019b5000-0000-7000-8000-000000000011', 'EXPENSE', 'Altro'),
    ('019b5000-0000-7000-8000-000000000012', 'INCOME', 'Stipendio'),
    ('019b5000-0000-7000-8000-000000000013', 'INCOME', 'Rimborsi'),
    ('019b5000-0000-7000-8000-000000000014', 'INCOME', 'Interessi e dividendi'),
    ('019b5000-0000-7000-8000-000000000015', 'INCOME', 'Regali'),
    ('019b5000-0000-7000-8000-000000000016', 'INCOME', 'Altro');
