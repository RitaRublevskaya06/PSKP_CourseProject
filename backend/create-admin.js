const bcrypt = require('bcryptjs');
const sql = require('mssql');
require('dotenv').config();

const dbConfig = {
    server: '127.0.0.1',
    port: 1433,
    database: 'ZooHotelDB',
    options: {
        encrypt: false,
        trustServerCertificate: true,
        trustedConnection: true,
        connectionTimeout: 30000,
        requestTimeout: 30000
    }
};

const testUsers = [
    {
        email: 'admin@zoohotel.com',
        password: 'Admin123!',
        fullName: 'Администратор',
        phone: null,
        roleId: 4
    },
    {
        email: 'employee@zoohotel.com',
        password: 'Employee456!',
        fullName: 'Иван Петров',
        phone: '+375291234567',
        roleId: 3
    },
    {
        email: 'employee2@zoohotel.com',
        password: 'Empl2456!',
        fullName: 'Мария Козлова',
        phone: '+375291112233',
        roleId: 3
    },
    {
        email: 'client@test.com',
        password: 'Client789!',
        fullName: 'Анна Сидорова',
        phone: '+375293334455',
        roleId: 2
    },
    {
        email: 'client2@test.com',
        password: 'Client2789!',
        fullName: 'Олег Смирнов',
        phone: '+375294445566',
        roleId: 2
    },
    {
        email: 'client3@test.com',
        password: 'Client3789!',
        fullName: 'Елена Орлова',
        phone: '+375295556677',
        roleId: 2
    }
];

async function createUsers() {
    console.log('Подключение к серверу: 127.0.0.1:1433');
    console.log('Режим: Windows Authentication');
    console.log('База данных: ZooHotelDB');
    
    try {
        const pool = await sql.connect(dbConfig);
        console.log('Подключено успешно');
        
        for (const user of testUsers) {
            const hashedPassword = await bcrypt.hash(user.password, 10);
            
            const checkUser = await pool.request()
                .input('email', sql.NVarChar, user.email)
                .query('SELECT UserId FROM Users WHERE Email = @email');
            
            if (checkUser.recordset.length === 0) {
                await pool.request()
                    .input('email', sql.NVarChar, user.email)
                    .input('pwd', sql.NVarChar, hashedPassword)
                    .input('name', sql.NVarChar, user.fullName)
                    .input('phone', sql.NVarChar, user.phone)
                    .input('roleId', sql.Int, user.roleId)
                    .query(`
                        INSERT INTO Users (Email, PasswordHash, FullName, Phone, RoleId, IsActive, LoyaltyPoints)
                        VALUES (@email, @pwd, @name, @phone, @roleId, 1, 0)
                    `);
                console.log('Создан: ' + user.fullName + ' (' + user.email + ')');
            } else {
                console.log('Уже существует: ' + user.email);
            }
        }
        
        console.log('Тестовые данные для входа:');
        console.log('Админ: admin@zoohotel.com / Admin123!');
        console.log('Сотрудник: employee@zoohotel.com / Employee456!');
        console.log('Сотрудник2: employee2@zoohotel.com / Empl2456!');
        console.log('Клиент: client@test.com / Client789!');
        console.log('Клиент2: client2@test.com / Client2789!');
        console.log('Клиент3: client3@test.com / Client3789!');
        
        await pool.close();
    } catch (err) {
        console.error('Ошибка подключения:', err.message);
    }
    
    process.exit();
}

createUsers();