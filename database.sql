CREATE DATABASE IF NOT EXISTS heloisa_beauty_studio
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE heloisa_beauty_studio;

CREATE TABLE IF NOT EXISTS services (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    name VARCHAR(120) NOT NULL,
    category VARCHAR(60) NOT NULL,
    duration_minutes SMALLINT UNSIGNED NOT NULL,
    price DECIMAL(10, 2) NOT NULL,
    maintenance_15_days_price DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    maintenance_20_days_price DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_services_name (name)
) ENGINE=InnoDB;

SET @has_maintenance_15_days_price = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'services'
      AND COLUMN_NAME = 'maintenance_15_days_price'
);
SET @add_maintenance_15_days_price = IF(
    @has_maintenance_15_days_price = 0,
    'ALTER TABLE services ADD COLUMN maintenance_15_days_price DECIMAL(10, 2) NOT NULL DEFAULT 0.00 AFTER price',
    'SELECT 1'
);
PREPARE add_maintenance_15_days_price FROM @add_maintenance_15_days_price;
EXECUTE add_maintenance_15_days_price;
DEALLOCATE PREPARE add_maintenance_15_days_price;

SET @has_maintenance_20_days_price = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'services'
      AND COLUMN_NAME = 'maintenance_20_days_price'
);
SET @add_maintenance_20_days_price = IF(
    @has_maintenance_20_days_price = 0,
    'ALTER TABLE services ADD COLUMN maintenance_20_days_price DECIMAL(10, 2) NOT NULL DEFAULT 0.00 AFTER maintenance_15_days_price',
    'SELECT 1'
);
PREPARE add_maintenance_20_days_price FROM @add_maintenance_20_days_price;
EXECUTE add_maintenance_20_days_price;
DEALLOCATE PREPARE add_maintenance_20_days_price;

CREATE TABLE IF NOT EXISTS appointments (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    customer_name VARCHAR(160) NOT NULL,
    customer_phone VARCHAR(24) NOT NULL,
    service_id BIGINT UNSIGNED NOT NULL,
    additional_service_id BIGINT UNSIGNED NULL,
    appointment_type ENUM('application', 'maintenance_15_days', 'maintenance_20_days') NOT NULL DEFAULT 'application',
    appointment_date DATE NOT NULL,
    appointment_time TIME NOT NULL,
    duration_minutes SMALLINT UNSIGNED NOT NULL DEFAULT 150,
    status ENUM('pending', 'confirmed', 'cancelled', 'completed') NOT NULL DEFAULT 'pending',
    admin_hidden_at TIMESTAMP NULL DEFAULT NULL,
    notes TEXT NULL,
    active_date DATE GENERATED ALWAYS AS (
        CASE WHEN status IN ('pending', 'confirmed') THEN appointment_date ELSE NULL END
    ) STORED,
    active_time TIME GENERATED ALWAYS AS (
        CASE WHEN status IN ('pending', 'confirmed') THEN appointment_time ELSE NULL END
    ) STORED,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_appointments_active_slot (active_date, active_time),
    KEY idx_appointments_date_status (appointment_date, status),
    KEY idx_appointments_customer_phone (customer_phone),
    CONSTRAINT fk_appointments_service
        FOREIGN KEY (service_id) REFERENCES services (id)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_appointments_additional_service
        FOREIGN KEY (additional_service_id) REFERENCES services (id)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

SET @has_appointment_type = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'appointments'
      AND COLUMN_NAME = 'appointment_type'
);
SET @add_appointment_type = IF(
    @has_appointment_type = 0,
    'ALTER TABLE appointments ADD COLUMN appointment_type ENUM(''application'', ''maintenance_15_days'', ''maintenance_20_days'') NOT NULL DEFAULT ''application'' AFTER service_id',
    'SELECT 1'
);
PREPARE add_appointment_type FROM @add_appointment_type;
EXECUTE add_appointment_type;
DEALLOCATE PREPARE add_appointment_type;

SET @has_appointment_additional_service_id = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'appointments'
      AND COLUMN_NAME = 'additional_service_id'
);
SET @add_appointment_additional_service_id = IF(
    @has_appointment_additional_service_id = 0,
    'ALTER TABLE appointments ADD COLUMN additional_service_id BIGINT UNSIGNED NULL AFTER service_id',
    'SELECT 1'
);
PREPARE add_appointment_additional_service_id FROM @add_appointment_additional_service_id;
EXECUTE add_appointment_additional_service_id;
DEALLOCATE PREPARE add_appointment_additional_service_id;

SET @has_appointment_duration_minutes = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'appointments'
      AND COLUMN_NAME = 'duration_minutes'
);
SET @add_appointment_duration_minutes = IF(
    @has_appointment_duration_minutes = 0,
    'ALTER TABLE appointments ADD COLUMN duration_minutes SMALLINT UNSIGNED NOT NULL DEFAULT 150 AFTER appointment_time',
    'SELECT 1'
);
PREPARE add_appointment_duration_minutes FROM @add_appointment_duration_minutes;
EXECUTE add_appointment_duration_minutes;
DEALLOCATE PREPARE add_appointment_duration_minutes;

SET @has_appointment_additional_service_fk = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
    WHERE CONSTRAINT_SCHEMA = DATABASE()
      AND TABLE_NAME = 'appointments'
      AND CONSTRAINT_NAME = 'fk_appointments_additional_service'
      AND CONSTRAINT_TYPE = 'FOREIGN KEY'
);
SET @add_appointment_additional_service_fk = IF(
    @has_appointment_additional_service_fk = 0,
    'ALTER TABLE appointments ADD CONSTRAINT fk_appointments_additional_service FOREIGN KEY (additional_service_id) REFERENCES services (id) ON UPDATE CASCADE ON DELETE RESTRICT',
    'SELECT 1'
);
PREPARE add_appointment_additional_service_fk FROM @add_appointment_additional_service_fk;
EXECUTE add_appointment_additional_service_fk;
DEALLOCATE PREPARE add_appointment_additional_service_fk;

SET @has_appointment_admin_hidden_at = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'appointments'
      AND COLUMN_NAME = 'admin_hidden_at'
);
SET @add_appointment_admin_hidden_at = IF(
    @has_appointment_admin_hidden_at = 0,
    'ALTER TABLE appointments ADD COLUMN admin_hidden_at TIMESTAMP NULL DEFAULT NULL AFTER status',
    'SELECT 1'
);
PREPARE add_appointment_admin_hidden_at FROM @add_appointment_admin_hidden_at;
EXECUTE add_appointment_admin_hidden_at;
DEALLOCATE PREPARE add_appointment_admin_hidden_at;

CREATE TABLE IF NOT EXISTS reviews (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    appointment_id BIGINT UNSIGNED NULL,
    customer_name VARCHAR(160) NOT NULL,
    photo_path VARCHAR(255) NULL,
    rating TINYINT UNSIGNED NOT NULL,
    comment TEXT NULL,
    approved BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_reviews_appointment (appointment_id),
    KEY idx_reviews_approved_rating (approved, rating),
    CONSTRAINT chk_reviews_rating CHECK (rating BETWEEN 1 AND 5),
    CONSTRAINT fk_reviews_appointment
        FOREIGN KEY (appointment_id) REFERENCES appointments (id)
        ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB;

SET @has_review_customer_name = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'reviews'
      AND COLUMN_NAME = 'customer_name'
);
SET @add_review_customer_name = IF(
    @has_review_customer_name = 0,
    'ALTER TABLE reviews ADD COLUMN customer_name VARCHAR(160) NULL AFTER appointment_id',
    'SELECT 1'
);
PREPARE add_review_customer_name FROM @add_review_customer_name;
EXECUTE add_review_customer_name;
DEALLOCATE PREPARE add_review_customer_name;

UPDATE reviews r
JOIN appointments a ON a.id = r.appointment_id
SET r.customer_name = a.customer_name
WHERE r.customer_name IS NULL OR r.customer_name = '';

ALTER TABLE reviews
    MODIFY COLUMN customer_name VARCHAR(160) NOT NULL,
    MODIFY COLUMN appointment_id BIGINT UNSIGNED NULL;

SET @has_review_photo_path = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'reviews'
      AND COLUMN_NAME = 'photo_path'
);
SET @add_review_photo_path = IF(
    @has_review_photo_path = 0,
    'ALTER TABLE reviews ADD COLUMN photo_path VARCHAR(255) NULL AFTER customer_name',
    'SELECT 1'
);
PREPARE add_review_photo_path FROM @add_review_photo_path;
EXECUTE add_review_photo_path;
DEALLOCATE PREPARE add_review_photo_path;

CREATE TABLE IF NOT EXISTS administrators (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    username VARCHAR(80) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_administrators_username (username)
) ENGINE=InnoDB;

INSERT INTO services
    (name, category, duration_minutes, price, maintenance_15_days_price, maintenance_20_days_price, active) VALUES
    ('Volume Brasileiro', 'Cílios', 90, 145.00, 80.00, 90.00, TRUE),
    ('Volume Egípcio', 'Cílios', 90, 155.00, 80.00, 90.00, TRUE),
    ('Design Personalizado', 'Sobrancelhas', 90, 30.00, 0.00, 0.00, TRUE),
    ('Design Personalizado com Henna', 'Sobrancelhas', 90, 45.00, 0.00, 0.00, TRUE),
    ('Brow Lamination', 'Sobrancelhas', 90, 100.00, 0.00, 0.00, TRUE)
ON DUPLICATE KEY UPDATE
    category = VALUES(category),
    duration_minutes = VALUES(duration_minutes),
    price = VALUES(price),
    maintenance_15_days_price = VALUES(maintenance_15_days_price),
    maintenance_20_days_price = VALUES(maintenance_20_days_price),
    active = VALUES(active);

UPDATE services SET duration_minutes = 90 WHERE active = TRUE;

UPDATE services
SET active = FALSE
WHERE name NOT IN (
    'Volume Brasileiro',
    'Volume Egípcio',
    'Design Personalizado',
    'Design Personalizado com Henna',
    'Brow Lamination'
);
