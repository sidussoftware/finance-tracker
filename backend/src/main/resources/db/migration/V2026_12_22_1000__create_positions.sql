-- Net worth: what the owner holds (positions) and its value at each month (position_values).
CREATE TABLE positions (
    id          uuid        PRIMARY KEY,
    name        text        NOT NULL,
    type        text        NOT NULL,
    currency    char(3)     NOT NULL,
    archived    boolean     NOT NULL DEFAULT false,
    version     bigint      NOT NULL DEFAULT 0,
    created_at  timestamptz NOT NULL DEFAULT now(),
    updated_at  timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT ck_positions_name CHECK (char_length(name) BETWEEN 1 AND 100),
    CONSTRAINT ck_positions_type CHECK (type IN ('CONTO', 'ETF', 'AZIONI', 'FONDI', 'CRYPTO',
        'PREVIDENZA_3A', 'CASSA_PENSIONE', 'IMMOBILI', 'ALTRO')),
    CONSTRAINT ck_positions_currency CHECK (currency ~ '^[A-Z]{3}$')
);

CREATE UNIQUE INDEX uq_positions_name ON positions (lower(name));

CREATE TABLE position_values (
    id          uuid           PRIMARY KEY,
    position_id uuid           NOT NULL,
    month       date           NOT NULL,
    quantity    numeric(28,10),
    price       numeric(19,8),
    value       numeric(19,4)  NOT NULL,
    created_at  timestamptz    NOT NULL DEFAULT now(),
    updated_at  timestamptz    NOT NULL DEFAULT now(),
    CONSTRAINT fk_position_values_position_id FOREIGN KEY (position_id)
        REFERENCES positions (id) ON DELETE RESTRICT,
    -- position_id first: it is also the index of the foreign key
    CONSTRAINT uq_position_values_position_id_month UNIQUE (position_id, month),
    CONSTRAINT ck_position_values_month CHECK (extract(day FROM month) = 1),
    CONSTRAINT ck_position_values_value CHECK (value >= 0),
    -- total mode: no quantity and price; quantity × price mode: value is exactly their product
    CONSTRAINT ck_position_values_quantity_price CHECK (
        (quantity IS NULL AND price IS NULL)
        OR (quantity IS NOT NULL AND price IS NOT NULL AND quantity >= 0 AND price >= 0
            AND value = round(quantity * price, 4))
    )
);

CREATE INDEX ix_position_values_month ON position_values (month);
