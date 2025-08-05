// Test database connection script
const mysql = require('mysql2/promise');
require('dotenv').config({ path: '.env.local' });

async function testConnection() {
  console.log('Testing database connection...');
  console.log('Host:', process.env.DB_HOST);
  console.log('Port:', process.env.DB_PORT);
  console.log('User:', process.env.DB_USER);
  console.log('Database:', process.env.DB_NAME);
  
  let connection = null;
  
  try {
    connection = await mysql.createConnection({
      host: process.env.DB_HOST,
      port: parseInt(process.env.DB_PORT || '3306'),
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      ssl: {
        rejectUnauthorized: false
      },
      connectTimeout: 10000,
    });
    
    console.log('✅ Successfully connected to database!');
    
    // Test Performance Schema access
    const [rows] = await connection.execute('SELECT COUNT(*) as count FROM performance_schema.events_statements_summary_by_digest LIMIT 1');
    console.log('✅ Performance Schema accessible:', rows[0].count, 'records found');
    
    // Test basic query
    const [info] = await connection.execute('SELECT VERSION() as version, DATABASE() as database');
    console.log('✅ Database info:', info[0]);
    
  } catch (error) {
    console.error('❌ Database connection failed:', error.message);
    
    if (error.code === 'ETIMEDOUT') {
      console.log('💡 Network timeout - check if Aurora cluster is accessible from your network');
    } else if (error.code === 'ER_ACCESS_DENIED_ERROR') {
      console.log('💡 Access denied - check your username and password');
    } else if (error.code === 'ENOTFOUND') {
      console.log('💡 Host not found - check the Aurora cluster endpoint');
    }
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}

testConnection();
