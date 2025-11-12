import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { 
  AuthenticationState, 
  AuthenticationCreds, 
  SignalDataTypeMap, 
  initAuthCreds,
  BufferJSON,
  proto
} from '@whiskeysockets/baileys';
import { AuthKey, AuthKeyDocument } from './auth-key.schema';
import { AuthCred, AuthCredDocument } from './auth-cred.schema';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectModel(AuthKey.name) private authKeyModel: Model<AuthKeyDocument>,
    @InjectModel(AuthCred.name) private authCredModel: Model<AuthCredDocument>,
  ) {}

  /**
   * Crea el estado de autenticación para una sesión usando MongoDB
   * Compatible con la interfaz de Baileys
   */
  async useMongoDBAuthState(sessionId: string): Promise<{
    state: AuthenticationState;
    saveCreds: () => Promise<void>;
  }> {
    let creds: AuthenticationCreds;
    let keys: any = {};

    // Cargar credenciales existentes o crear nuevas
    const existingCreds = await this.authCredModel.findOne({ sessionId });
    
    if (existingCreds) {
      // Deserializar credenciales correctamente
      creds = this.deserializeCreds(existingCreds.credentials);
      this.logger.log(`Loaded existing credentials for session ${sessionId}`);
    } else {
      creds = initAuthCreds();
      this.logger.log(`Created new credentials for session ${sessionId}`);
    }

    // Cargar llaves existentes
    const existingKeys = await this.authKeyModel.find({ sessionId });
    
    for (const keyDoc of existingKeys) {
      const keyData = this.deserializeKey(keyDoc.keyData);
      if (keyData !== null) {
        keys[keyDoc.keyId] = keyData;
      }
    }

    this.logger.log(`Loaded ${Object.keys(keys).length} keys for session ${sessionId}`);

    const state: AuthenticationState = {
      creds,
      keys: {
        get: (type: string, ids: string[]) => {
          const result: any = {};
          for (const id of ids) {
            const key = keys[`${type}:${id}`];
            if (key) {
              result[id] = key;
            }
          }
          return result;
        },
        set: async (data: any) => {
          const promises: Promise<any>[] = [];
          
          for (const type in data) {
            const typeData = data[type];
            
            for (const id in typeData) {
              const keyId = `${type}:${id}`;
              const keyData = typeData[id];
              
              if (keyData === null || keyData === undefined) {
                // Eliminar clave
                promises.push(this.deleteKey(sessionId, keyId));
                delete keys[keyId];
              } else {
                // Guardar o actualizar clave
                promises.push(this.saveKey(sessionId, keyId, keyData));
                keys[keyId] = keyData;
              }
            }
          }
          
          await Promise.all(promises);
        }
      }
    };

    const saveCreds = async () => {
      try {
        const serializedCreds = this.serializeCreds(creds);
        
        await this.authCredModel.findOneAndUpdate(
          { sessionId },
          {
            sessionId,
            credentials: serializedCreds,
            updatedAt: new Date(),
          },
          { 
            upsert: true, 
            new: true,
            setDefaultsOnInsert: true 
          }
        );

        this.logger.debug(`Saved credentials for session ${sessionId}`);
      } catch (error) {
        this.logger.error(`Error saving credentials for session ${sessionId}:`, error);
        throw error;
      }
    };

    return { state, saveCreds };
  }

  /**
   * Guarda una clave en la base de datos
   */
  private async saveKey(sessionId: string, keyId: string, keyData: any): Promise<void> {
    try {
      const serializedKey = this.serializeKey(keyData);
      
      await this.authKeyModel.findOneAndUpdate(
        { sessionId, keyId },
        {
          sessionId,
          keyId,
          keyData: serializedKey,
          updatedAt: new Date(),
        },
        { 
          upsert: true, 
          new: true,
          setDefaultsOnInsert: true 
        }
      );
    } catch (error) {
      this.logger.error(`Error saving key ${keyId} for session ${sessionId}:`, error);
      throw error;
    }
  }

  /**
   * Elimina una clave de la base de datos
   */
  private async deleteKey(sessionId: string, keyId: string): Promise<void> {
    try {
      await this.authKeyModel.deleteOne({ sessionId, keyId });
    } catch (error) {
      this.logger.error(`Error deleting key ${keyId} for session ${sessionId}:`, error);
      throw error;
    }
  }

  /**
   * Serializa las credenciales para almacenar en MongoDB
   */
  private serializeCreds(creds: AuthenticationCreds): any {
    try {
      // Usar BufferJSON para serializar correctamente los buffers
      return JSON.parse(JSON.stringify(creds, BufferJSON.replacer));
    } catch (error) {
      this.logger.error('Error serializing credentials:', error);
      return creds;
    }
  }

  /**
   * Deserializa las credenciales desde MongoDB
   */
  private deserializeCreds(credsData: any): AuthenticationCreds {
    try {
      if (!credsData) return initAuthCreds();
      
      // Si es un string JSON, parsearlo
      if (typeof credsData === 'string') {
        return JSON.parse(credsData, BufferJSON.reviver);
      }
      
      // Si es un objeto, convertirlo a JSON y luego parsearlo para aplicar BufferJSON.reviver
      if (typeof credsData === 'object') {
        const jsonString = JSON.stringify(credsData);
        return JSON.parse(jsonString, BufferJSON.reviver);
      }
      
      return credsData as AuthenticationCreds;
    } catch (error) {
      this.logger.error('Error deserializing credentials:', error);
      return initAuthCreds();
    }
  }

  /**
   * Serializa una clave para almacenar en MongoDB
   */
  private serializeKey(key: any): any {
    try {
      return JSON.parse(JSON.stringify(key, BufferJSON.replacer));
    } catch (error) {
      this.logger.error('Error serializing key:', error);
      return key;
    }
  }

  /**
   * Deserializa una clave desde MongoDB
   */
  private deserializeKey(keyData: any): any {
    try {
      if (!keyData) return null;
      
      // Si es un string JSON, parsearlo
      if (typeof keyData === 'string') {
        return JSON.parse(keyData, BufferJSON.reviver);
      }
      
      // Si es un objeto, convertirlo a JSON y luego parsearlo para aplicar BufferJSON.reviver
      if (typeof keyData === 'object') {
        const jsonString = JSON.stringify(keyData);
        return JSON.parse(jsonString, BufferJSON.reviver);
      }
      
      return keyData;
    } catch (error) {
      this.logger.error('Error deserializing key:', error);
      return null;
    }
  }

  /**
   * Elimina todos los datos de autenticación de una sesión
   */
  async deleteSessionAuth(sessionId: string): Promise<void> {
    try {
      await Promise.all([
        this.authCredModel.deleteOne({ sessionId }),
        this.authKeyModel.deleteMany({ sessionId }),
      ]);
      
      this.logger.log(`Deleted all auth data for session ${sessionId}`);
    } catch (error) {
      this.logger.error(`Error deleting auth data for session ${sessionId}:`, error);
      throw error;
    }
  }

  /**
   * Verifica si una sesión tiene credenciales válidas
   */
  async hasValidCredentials(sessionId: string): Promise<boolean> {
    try {
      const creds = await this.authCredModel.findOne({ sessionId });
      return !!(creds && creds.credentials);
    } catch (error) {
      this.logger.error(`Error checking credentials for session ${sessionId}:`, error);
      return false;
    }
  }

  /**
   * Obtiene estadísticas de autenticación para una sesión
   */
  async getAuthStats(sessionId: string): Promise<{
    hasCredentials: boolean;
    keyCount: number;
    createdAt?: Date;
    updatedAt?: Date;
  }> {
    try {
      const [credsDoc, keyCount] = await Promise.all([
        this.authCredModel.findOne({ sessionId }),
        this.authKeyModel.countDocuments({ sessionId }),
      ]);

      return {
        hasCredentials: !!credsDoc,
        keyCount,
        createdAt: credsDoc?.createdAt,
        updatedAt: credsDoc?.updatedAt,
      };
    } catch (error) {
      this.logger.error(`Error getting auth stats for session ${sessionId}:`, error);
      return {
        hasCredentials: false,
        keyCount: 0,
      };
    }
  }
}