CREATE DATABASE IF NOT EXISTS heloisa_beauty_studio
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE heloisa_beauty_studio;

SET @has_appointment_additional_service_id = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'appointments'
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
                                  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'appointments'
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
                                                            WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'appointments'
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
                                                                                    
                                                                                    UPDATE services SET duration_minutes = 60 WHERE active = TRUE;

CREATE TABLE IF NOT EXISTS services (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    name VARCHAR(120) NOT NULL,
    category VARCHAR(60) NOT NULL,
    duration_minutes SMALLINT UNSIGNED NOT NULL,
    price DECIMAL(10, 2) NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_services_name (name)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS appointments (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    customer_name VARCHAR(160) NOT NULL,
    customer_phone VARCHAR(24) NOT NULL,
    service_id BIGINT UNSIGNED NOT NULL,
    appointment_date DATE NOT NULL,
    appointment_time TIME NOT NULL,
    status ENUM('pending', 'confirmed', 'cancelled', 'completed') NOT NULL DEFAULT 'pending',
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
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS reviews (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    appointment_id BIGINT UNSIGNED NOT NULL,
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

CREATE TABLE IF NOT EXISTS administrators (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    username VARCHAR(80) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_administrators_username (username)
) ENGINE=InnoDB;

INSERT INTO services (name, category, duration_minutes, price) VALUES
    ('Volume Brasileiro', 'Cílios', 105, 180.00),
    ('Fio a Fio Clássico', 'Cílios', 90, 160.00),
    ('Fox Eyes', 'Cílios', 120, 210.00),
    ('Henna simples', 'Sobrancelhas', 60, 150.00),
    ('Combo Olhar Completo', 'Combos', 150, 230.00)
ON DUPLICATE KEY UPDATE name = VALUES(name);

SELECT user, host, plugin
FROM mysql.user
WHERE user = 'heloisa_api';