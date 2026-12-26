import { ReceiptSettlementService } from './receipt-settlement.service';
import { validateForeignReceipt } from './foreign-receipt';
import { validateInspectionStep } from './inspection-validation';
import {
  HttpStatus,
  Injectable,
  Logger,
  Scope,
  UseFilters,
} from '@nestjs/common';
import * as moment from 'moment';

import {
  CompleteTaskBody,
  CompleteTaskParams,
  GetTasksQueryDto,
  CompleteTasksHeadersDto,
  GetTasksParamsDto,
  GetMyTasksHeadersDto,
  GetMyTasksParamsDto,
  GetMyTasksQueryDto,
  ReAssignTaskBody,
  ClaimTaskBody,
} from './dtos';
import { ProcessInstanceRepositoryImpl } from '../process-instances/repository/process-instances.repository.impl';
import { UserTasksRepositoryImpl } from './repository/user-tasks.repository.impl';
import { Executor } from './providers/executor';
import { CommonHeadersDto } from 'src/shared/dtos';
import {
  GetProcessInstanceStatsQueryDto,
  GetQueryDto,
} from '../process-instances/dtos';
import { InputStatuses } from 'src/common/const/enums';
import { Constants } from 'src/common/const/constants';
import { CustomMessages } from 'src/common/const/custom-messages';
import CustomResponse from 'src/common/providers/custom-response.service';
import CustomError from 'src/common/providers/custom-error';
import { ActiveUserData } from '../iam/authentication/interfaces/active-user-data.interface';
import { ProcessInstanceService } from '../process-instances/process-instances.service';
import { AppConfigService } from 'src/config/app/config.service';
import { userTaskKeys } from 'src/common/utils/utils';
import { Server, Socket } from 'socket.io';
import { WsException } from '@nestjs/websockets';
import { AuthenticationService } from '../iam/authentication/authentication.service';
import { BuyerService } from '../users/services/buyer.service';
import { validateQazvinForm } from './qazvin-validation';
import { SamplingInventoryService } from '../product/sampling-inventory.service';

@Injectable()
export class TasksService {
  private readonly logger: Logger = new Logger(TasksService.name);
  private taskSocket: Server;
  setSocket(server: Server) {
    this.taskSocket = server;
  }
  constructor(
    private processInstanceRepositoryImpl: ProcessInstanceRepositoryImpl,
    private userTaskRepositoryImpl: UserTasksRepositoryImpl,
    private execute: Executor,
    private processInstanceService: ProcessInstanceService,
    private appConfigService: AppConfigService,
    private authService: AuthenticationService,
    private samplingInventory: SamplingInventoryService,
    private readonly buyers: BuyerService,
    private readonly settlements: ReceiptSettlementService,
  ) {}

  private static readonly SUPER_ADMIN_GROUP = 'super-admin';

  private isSuperAdmin(user: ActiveUserData): boolean {
    return !!user.groups?.includes(TasksService.SUPER_ADMIN_GROUP);
  }

  /**
   * Who an unassigned task is offered to.
   * `super-admin` bypasses candidate membership (full claim pool) without
   * changing isolation for other roles.
   */
  private candidateConditions(user: ActiveUserData): any[] {
    if (this.isSuperAdmin(user)) {
      // Match any task document — callers still combine with assignee/status.
      return [{ _id: { $exists: true } }];
    }
    return [
      { 'candidate.users': user.id },
      { 'candidate.users': user.phoneNo },
      { 'candidate.groups': { $in: user.groups } },
    ];
  }

  /**
   * Assigned / watcher visibility. `super-admin` sees every process task
   * (including hard-assigned Assignees.* / owner rows).
   */
  private assignedAccessOrConditions(user: ActiveUserData): any[] {
    if (this.isSuperAdmin(user)) {
      return [{ _id: { $exists: true } }];
    }
    return [{ assignee: user.id }, { watchers: user.id }];
  }

  /**
   * Inbox visibility: own assigned/watched + claimable unassigned, or all
   * for `super-admin`.
   */
  private inboxAccessOrConditions(user: ActiveUserData): any[] {
    if (this.isSuperAdmin(user)) {
      return [{ _id: { $exists: true } }];
    }
    return [
      { assignee: user.id },
      { watchers: user.id },
      ...this.candidateConditions(user).map((c) => ({
        ...c,
        assignee: null,
      })),
    ];
  }

  /**
   * Exposed method to complete the task
   * @param params {object} - Defined query params
   * @param completeTaskDto {object} - Input parameters to complete the task
   * @returns {Promise} - CustomError or CustomResponse, e.g. {statusCode: 400, message: "", error: {}}/{statusCode: 200, message: "", result: {}}
   */
  async completeTask(
    user: ActiveUserData,
    params: CompleteTaskParams,
    taskData: CompleteTaskBody,
  ): Promise<CustomResponse | CustomError> {
    try {
      // Assignee must complete; super-admin may complete any task (full access).
      const userTask = await this.userTaskRepositoryImpl.findOne(
        this.isSuperAdmin(user)
          ? { taskId: taskData.taskId }
          : { taskId: taskData.taskId, assignee: user.id },
      );
      if (!userTask) {
        throw new CustomError(
          HttpStatus.FORBIDDEN,
          CustomMessages.UNAUTHORIZED_ACTIVITY,
        );
      }

      // check buyers processInstance without file
      const withoutFileThreshold =
        this.appConfigService.processWithoutFileThreshold;
      const matchingTask = userTaskKeys.find(
        (task) =>
          userTask.processDefinitionKey === task.processDefinitionKey &&
          taskData.taskKey === task.taskKey,
      );
      if (
        withoutFileThreshold &&
        matchingTask &&
        taskData.status &&
        taskData.status === InputStatuses.COMPLETE &&
        taskData.parameters.Buyer?.id
      ) {
        const getQueryDto: GetQueryDto = new GetQueryDto();
        getQueryDto.filters = `{"parameters.Buyer.id":"${taskData.parameters.Buyer.id}"}`;
        getQueryDto.props = 'Buyer.id';
        const fileSummary =
          await this.processInstanceService.processInstanceFileSummary(
            getQueryDto,
          );

        if (
          fileSummary?.data[0]?.processInstanceWithoutFile?.length >=
          withoutFileThreshold
        ) {
          throw new CustomError(
            HttpStatus.FORBIDDEN,
            `این خریدار ${
              fileSummary?.data[0]?.caseNoWithoutFile?.length
            } درخواست بدون عکس دارد (${fileSummary?.data[0]?.caseNoWithoutFile?.join(
              '، ',
            )}) و نمی‌توان درخواست جدیدی برای آن ایجاد کرد.`,
          );
        }
      }

      const condition = {
        _id: params.processInstanceId,
      };
      if (taskData.taskId) {
        condition['stages._id'] = taskData.taskId;
        condition['stages.type'] = Constants.STAGE_TYPES.ACTIVITY;
      }
      const processInstance = await this.processInstanceRepositoryImpl.findOne(
        condition,
      );
      if (!processInstance) {
        throw new CustomError(
          HttpStatus.BAD_REQUEST,
          CustomMessages.BAD_REQUEST,
        );
      }

      switch (taskData.status) {
        case InputStatuses.COMPLETE:
          if (!(taskData.taskId || taskData.taskKey)) {
            throw new CustomError(HttpStatus.BAD_REQUEST, 'task not found');
          }
          const taskDetails = processInstance.stages.find((obj) => {
            if (taskData.taskId) {
              return obj._id.toString() === taskData.taskId;
            }
            if (taskData.taskKey) {
              return obj.key.toString() === taskData.taskKey;
            }
          });

          if (
            taskDetails.status === Constants.STAGE_STATUSES.COMPLETED ||
            taskDetails.status === Constants.STAGE_STATUSES.STARTED
          ) {
            throw new CustomError(
              HttpStatus.BAD_REQUEST,
              `Already ${taskDetails.status}`,
            );
          }
          if (
            processInstance.status === Constants.STAGE_STATUSES.ON_HOLD ||
            processInstance.status === Constants.STAGE_STATUSES.CANCELLED
          ) {
            throw new CustomError(
              HttpStatus.BAD_REQUEST,
              `The flow is in ${processInstance.status} state`,
            );
          }

          if (
            taskDetails.status !== Constants.STAGE_STATUSES.ACTIVE &&
            taskDetails.status !== Constants.STAGE_STATUSES.ERROR
          ) {
            throw new CustomError(
              HttpStatus.BAD_REQUEST,
              CustomMessages.TASK_NOT_ACTIVE,
            );
          }

          const parameters = {
            ...processInstance.parameters,
            ...taskData.parameters,
          };
          if (
            userTask.processDefinitionKey === 'Inspection_Payment_ReceiptRecord' &&
            taskDetails.key === 'PaymentForm'
          ) {
            validateForeignReceipt(parameters);
          }
          validateInspectionStep(
            userTask.processDefinitionKey,
            taskDetails.key,
            parameters,
          );
          await this.processInstanceService.setTariffGroups(parameters);
          if (parameters.TariffGoodsGroups) {
            taskData.parameters = {
              ...taskData.parameters,
              TariffGoodsGroups: parameters.TariffGoodsGroups,
            };
          }

          if (taskDetails.subType === Constants.STAGE_SUB_TYPES.END) {
            // mark current task as complete
            await this.execute.makeFlowEnd(
              processInstance,
              taskDetails,
              taskData,
              user.id,
            );
            return new CustomResponse(
              HttpStatus.OK,
              CustomMessages.WORKFLOW_ENDED,
            );
          }

          if (
            taskDetails.subType === Constants.STAGE_SUB_TYPES.SUB_PROCESS &&
            taskDetails.processInstanceId
          ) {
            const childProcessInstance =
              await this.processInstanceRepositoryImpl.findOne({
                _id: taskDetails.processInstanceId,
                status: Constants.STAGE_STATUSES.COMPLETED,
              });
            if (!childProcessInstance) {
              throw new CustomError(
                HttpStatus.BAD_REQUEST,
                CustomMessages.CHILD_PROCESS_INSTANCE_NOT_COMPLETED,
              );
            }
          }
          // mark current task as complete
          const qazvin = userTask.processDefinitionKey === 'QazvinSampling' &&
            taskDetails.key === 'QazvinSamplingForm';
          if (qazvin) {
            const data = taskData.parameters ?? {};
            const buyer = typeof data.BuyerId === 'string' && /^[a-f0-9]{24}$/i.test(data.BuyerId)
              ? await this.buyers.findById(data.BuyerId) : null;
            if (!buyer) throw new CustomError(HttpStatus.BAD_REQUEST, 'خریدار معتبر انتخاب کنید.');
            data.BuyerName = buyer.name;
            data.BuyerAddress = buyer.address || '';
            data.BuyerNationalId = buyer.nationalCode || '';
            data.BuyerEconomicCode = buyer.economicCode?.trim() || buyer.metadata?.economicCode?.trim() || '';
            validateQazvinForm(data);
            data.InspectorPersonnelNo = await this.samplingInventory.personnelCode(user, data.SamplerId);
          }
          const inventory = this.samplingInventory.prepare(
            userTask.processDefinitionKey,
            taskDetails.key,
            processInstance.parameters ?? {},
            taskData.parameters ?? {},
          );
          await this.execute.makeTaskComplete(
            processInstance,
            taskDetails,
            taskData,
            user.id,
            this.settlements.handles(processInstance, taskDetails.key, parameters)
              ? (values) => this.settlements.complete(user, processInstance, taskDetails, values,
                  session => this.processInstanceRepositoryImpl.findOneAndUpdate(
                    {
                      _id: processInstance._id,
                      status: processInstance.status,
                      stages: { $elemMatch: { _id: taskDetails._id, status: taskDetails.status } },
                    },
                    values, false, session,
                  ),
                )
              : inventory?.claims.length
              ? (values) => this.samplingInventory.complete(
                  user,
                  { ...inventory, taskId: String(taskDetails._id) },
                  async (session) => {
                    if (qazvin) {
                      await this.processInstanceService.recordSamplingIncome(
                        String(processInstance._id), values.parameters as Record<string, any>, user, session,
                      );
                    }
                    return this.processInstanceRepositoryImpl.findOneAndUpdate(
                      {
                        _id: processInstance._id,
                        status: processInstance.status,
                        stages: { $elemMatch: { _id: taskDetails._id, status: taskDetails.status } },
                      },
                      values,
                      false,
                      session,
                    );
                  },
                )
              : undefined,
          );
          break;
        case InputStatuses.HOLD:
          if (processInstance.status === Constants.STAGE_STATUSES.ON_HOLD) {
            throw new CustomError(
              HttpStatus.BAD_REQUEST,
              `Already ${processInstance.status}`,
            );
          }

          await this.execute.makeFlowHold(processInstance, user.id, taskData);
          break;
        case InputStatuses.CANCEL:
          if (processInstance.status === Constants.STAGE_STATUSES.CANCELLED) {
            throw new CustomError(
              HttpStatus.BAD_REQUEST,
              `Already ${processInstance.status}`,
            );
          }
          await this.execute.makeFlowCancel(processInstance, taskData, user.id);

          break;
        case InputStatuses.RESUME:
          if (processInstance.status === Constants.STAGE_STATUSES.ACTIVE) {
            throw new CustomError(
              HttpStatus.BAD_REQUEST,
              `Already ${processInstance.status}`,
            );
          }
          if (processInstance.status !== Constants.STAGE_STATUSES.ON_HOLD) {
            throw new CustomError(
              HttpStatus.BAD_REQUEST,
              CustomMessages.FLOW_NOT_ON_HOLD,
            );
          }
          await this.execute.makeFlowResume(processInstance, user.id);
          break;
        default:
          if (
            processInstance.status === Constants.STAGE_STATUSES.ON_HOLD ||
            processInstance.status === Constants.STAGE_STATUSES.CANCELLED
          ) {
            throw new CustomError(
              HttpStatus.BAD_REQUEST,
              `The flow is in ${processInstance.status} state`,
            );
          }
          if ((userTask.processDefinitionKey?.endsWith('Sampling') ||
            userTask.processDefinitionKey === 'Inspection_Payment_ReceiptRecord') && userTask.status !== 'todo') {
            throw new CustomError(HttpStatus.CONFLICT, 'ذخیره روی کار پایان‌یافته امکان‌پذیر نیست.');
          }
          await this.execute.saveParams(processInstance, taskData, user.id);
          break;
      }
      return new CustomResponse(HttpStatus.OK, CustomMessages.TASK_UPDATED);
    } catch (err) {
      this.logger.error(err);

      throw err;
    }
  }

  /**
   * Re-assigne the task
   * @param headers {object} - Defined request headers
   * @param params {object} - Defined query params
   * @param taskData {object} - Input parameters
   * @returns {Promise} - CustomError or CustomResponse, e.g. {statusCode: 400, message: "", error: {}}/{statusCode: 200, message: "", result: {}}
   */
  async reassignTask(
    user: ActiveUserData,
    params: CompleteTaskParams,
    taskData: ReAssignTaskBody,
  ): Promise<CustomResponse | CustomError> {
    try {
      const condition = {
        _id: params.processInstanceId,
      };
      if (taskData.taskId) {
        condition['stages._id'] = taskData.taskId;
        condition['stages.type'] = Constants.STAGE_TYPES.ACTIVITY;
      }
      if (!(taskData.assignee && taskData.watchers)) {
        throw new CustomError(
          HttpStatus.BAD_REQUEST,
          'assignee and watchers must be specified',
        );
      }
      const processInstance = await this.processInstanceRepositoryImpl.findOne(
        condition,
      );
      if (!processInstance) {
        throw new CustomError(
          HttpStatus.BAD_REQUEST,
          CustomMessages.BAD_REQUEST,
        );
      }

      if (!(taskData.taskId || taskData.taskKey)) {
        throw new CustomError(HttpStatus.BAD_REQUEST, 'task not found');
      }

      const taskDetails = processInstance.stages.find((obj) => {
        if (taskData.taskId) {
          return obj._id.toString() === taskData.taskId;
        }
        if (taskData.taskKey) {
          return obj.key.toString() === taskData.taskKey;
        }
      });
      // change task assignee
      await this.execute.changeTaskAssignee(
        processInstance.id,
        taskDetails,
        taskData.assignee,
        taskData.watchers,
      );

      return new CustomResponse(HttpStatus.OK, CustomMessages.TASK_UPDATED);
    } catch (err) {
      this.logger.error(err);

      throw err;
    }
  }

  async claimTask(
    user: ActiveUserData,
    taskId: string,
  ): Promise<CustomResponse | CustomError> {
    try {
      // Normal users: unassigned + candidate match.
      // super-admin: any todo task (take over hard-assigned Assignees rows).
      const condition = this.isSuperAdmin(user)
        ? { $and: [{ taskId }, { status: 'todo' }] }
        : {
            $and: [
              { taskId },
              { assignee: null },
              { status: 'todo' },
              { $or: this.candidateConditions(user) },
            ],
          };

      const task = await this.userTaskRepositoryImpl.findOne(condition);
      if (!task) {
        throw new CustomError(
          HttpStatus.BAD_REQUEST,
          'This task in not exist or you cannot assign this task to yourself',
        );
      }

      const setValuesTask = { assignee: user.id };
      const condition1 = { taskId };
      this.logger.log(
        `User Tasks updating for condition1 [${JSON.stringify(condition1)}]`,
      );
      const response = await this.userTaskRepositoryImpl.findOneAndUpdate(
        condition1,
        setValuesTask,
      );
      this.taskSocket.to(user.id).emit('newTask', {
        processInstanceId: task.processInstanceId,
        taskId: task._id,
      });

      this.logger.log(
        `User Tasks updated for the task taskId: [${JSON.stringify(
          response.taskId,
        )}]`,
      );
      return new CustomResponse(HttpStatus.OK, CustomMessages.TASK_UPDATED);
    } catch (err) {
      this.logger.error(err);

      throw err;
    }
  }

  // async update(id: string, updateUserTaskDto: UpdateUserTaskDto): Promise<CustomResponse | CustomError> {
  //   const workflow = await this.userTaskRepositoryImpl.findOne({ id: id });
  //   if (!workflow) {
  //     throw new CustomError(HttpStatus.BAD_REQUEST, CustomMessages.WORKFLOW_NOT_FOUND);
  //   }
  //   updateUserTaskDto['version'] = workflow.version + 1;
  //   // const updatedUserTask = { ...updateUserTaskDto, ...workflow };
  //   const data = [] //await this.userTaskRepositoryImpl.create(updatedUserTask);
  //   return new CustomResponse(HttpStatus.OK, CustomMessages.WORKFLOW_UPDATED, data);
  // }

  /**
   * Find all tasks assigned to an assignee
   * @param headers {object} - Defined request headers
   * @param query {object} - Defined query params
   * @returns {Promise} - CustomError or CustomResponse, e.g. {statusCode: 400, message: "", error: {}}/{statusCode: 200, message: "", result: {}}
   */
  async findAllUserAssignedTodoTasks(
    user: ActiveUserData,
    query: GetMyTasksQueryDto,
  ): Promise<CustomResponse | CustomError> {
    const referredByPopulate = {
      path: 'referredBy',
      select: '_id name lastname username branchId',
    };
    const condition = { $and: [] };
    let customFilters = null;
    let filters = null;
    let sort = null;

    try {
      if (query.filters) {
        filters = JSON.parse(query.filters);
        condition.$and.push(filters);
      }

      if (query.customFilters) {
        customFilters = JSON.parse(query.customFilters);
        switch (customFilters['filterBy']) {
          case 'overdue':
            condition.$and.push({
              $and: [
                { expEndDate: { $ne: -1 } },
                { expEndDate: { $lt: Date.now() } },
              ],
            });
            break;
          case 'today':
            condition.$and.push({
              $and: [
                { expEndDate: { $gt: moment().startOf('day').valueOf() } },
                { expEndDate: { $lte: moment().endOf('day').valueOf() } },
              ],
            });
            break;
          case 'upcoming':
            condition.$and.push({
              $or: [
                { expEndDate: { $gt: moment().endOf('day').valueOf() } },
                { expEndDate: -1 },
              ],
            });
            break;
        }
        if (customFilters.expEndDate) {
          condition.$and.push({
            $and: [
              {
                expEndDate: {
                  $gt: moment(customFilters.expEndDate)
                    .startOf('day')
                    .valueOf(),
                },
              },
              {
                expEndDate: {
                  $lte: moment(customFilters.expEndDate).endOf('day').valueOf(),
                },
              },
            ],
          });
        }
        if (customFilters.startDate && customFilters.endDate) {
          condition.$and.push({
            createdAt: {
              $gt: moment(customFilters.startDate).startOf('day'),
              $lte: moment(customFilters.endDate).endOf('day'),
            },
          });
        }
      }
      if (query.search) {
        const search = JSON.parse(query.search);
        // condition.$and = [];
        const orCond = { $or: [] };
        for (const key in search) {
          if (search.hasOwnProperty(key)) {
            const obj = {};
            obj[key] = { $regex: new RegExp(search[key], 'i') };
            orCond.$or.push(obj);
          }
        }
        condition.$and.push(orCond);
      }

      if (query.sort) {
        sort = JSON.parse(query.sort);
      }
    } catch (err) {
      this.logger.error(err);

      throw new CustomError(
        HttpStatus.BAD_REQUEST,
        ` [filters or customFilters] ${CustomMessages.INVALID_JSON}`,
      );
    }
    condition.$and.push({ assignee: { $ne: null } });
    condition.$and.push({ status: 'todo' });
    condition.$and.push({
      $or: this.assignedAccessOrConditions(user),
    });
    const count = await this.userTaskRepositoryImpl.count(condition);
    const data = await this.userTaskRepositoryImpl.find(
      condition,
      {},
      query.page,
      query.size,
      sort || { $natural: -1 },
      referredByPopulate,
    );
    return new CustomResponse(HttpStatus.OK, CustomMessages.SUCCESS, {
      count,
      data,
    });
  }

  async findAllUserAssignedTasksByStatus(
    user: ActiveUserData,
    query: GetMyTasksQueryDto,
  ): Promise<CustomResponse | CustomError> {
    const referredByPopulate = {
      path: 'referredBy',
      select: '_id name lastname username branchId',
    };
    const condition = { $and: [] };
    let customFilters = null;
    let filters = null;
    let sort = null;

    try {
      if (query.filters) {
        filters = JSON.parse(query.filters);
        condition.$and.push(filters);
      }

      if (query.customFilters) {
        customFilters = JSON.parse(query.customFilters);
        switch (customFilters['filterBy']) {
          case 'overdue':
            condition.$and.push({
              $and: [
                { expEndDate: { $ne: -1 } },
                { expEndDate: { $lt: Date.now() } },
              ],
            });
            break;
          case 'today':
            condition.$and.push({
              $and: [
                { expEndDate: { $gt: moment().startOf('day').valueOf() } },
                { expEndDate: { $lte: moment().endOf('day').valueOf() } },
              ],
            });
            break;
          case 'upcoming':
            condition.$and.push({
              $or: [
                { expEndDate: { $gt: moment().endOf('day').valueOf() } },
                { expEndDate: -1 },
              ],
            });
            break;
        }
        if (customFilters.expEndDate) {
          condition.$and.push({
            $and: [
              {
                expEndDate: {
                  $gt: moment(customFilters.expEndDate)
                    .startOf('day')
                    .valueOf(),
                },
              },
              {
                expEndDate: {
                  $lte: moment(customFilters.expEndDate).endOf('day').valueOf(),
                },
              },
            ],
          });
        }
        if (customFilters.startDate && customFilters.endDate) {
          condition.$and.push({
            createdAt: {
              $gt: moment(customFilters.startDate).startOf('day'),
              $lte: moment(customFilters.endDate).endOf('day'),
            },
          });
        }
      }
      if (query.search) {
        const search = JSON.parse(query.search);
        // condition.$and = [];
        const orCond = { $or: [] };
        for (const key in search) {
          if (search.hasOwnProperty(key)) {
            const obj = {};
            obj[key] = { $regex: new RegExp(search[key], 'i') };
            orCond.$or.push(obj);
          }
        }
        condition.$and.push(orCond);
      }

      if (query.sort) {
        sort = JSON.parse(query.sort);
      }
    } catch (err) {
      this.logger.error(err);

      throw new CustomError(
        HttpStatus.BAD_REQUEST,
        ` [filters or customFilters] ${CustomMessages.INVALID_JSON}`,
      );
    }
    condition.$and.push({ assignee: { $ne: null } });
    // condition.$and.push({ status: 'todo' });
    condition.$and.push({
      $or: this.assignedAccessOrConditions(user),
    });
    const count = await this.userTaskRepositoryImpl.count(condition);
    const data = await this.userTaskRepositoryImpl.find(
      condition,
      {},
      query.page,
      query.size,
      sort || { $natural: -1 },
      referredByPopulate,
    );
    return new CustomResponse(HttpStatus.OK, CustomMessages.SUCCESS, {
      count,
      data,
    });
  }

  async findAllUserInboxTask(
    user: ActiveUserData,
    query: GetMyTasksQueryDto,
  ): Promise<CustomResponse | CustomError> {
    const referredByPopulate = {
      path: 'referredBy',
      select: '_id name lastname username branchId',
    };
    const props = query.props?.split(',');

    const condition = { $and: [] };
    let customFilters = null;
    let filters = null;
    let sort = null;

    try {
      if (query.filters) {
        filters = JSON.parse(query.filters);
        condition.$and.push(filters);
      }

      if (query.customFilters) {
        customFilters = JSON.parse(query.customFilters);
        switch (customFilters['filterBy']) {
          case 'overdue':
            condition.$and.push({
              $and: [
                { expEndDate: { $ne: -1 } },
                { expEndDate: { $lt: Date.now() } },
              ],
            });
            break;
          case 'today':
            condition.$and.push({
              $and: [
                { expEndDate: { $gt: moment().startOf('day').valueOf() } },
                { expEndDate: { $lte: moment().endOf('day').valueOf() } },
              ],
            });
            break;
          case 'upcoming':
            condition.$and.push({
              $or: [
                { expEndDate: { $gt: moment().endOf('day').valueOf() } },
                { expEndDate: -1 },
              ],
            });
            break;
        }
        if (customFilters.expEndDate) {
          condition.$and.push({
            $and: [
              {
                expEndDate: {
                  $gt: moment(customFilters.expEndDate)
                    .startOf('day')
                    .valueOf(),
                },
              },
              {
                expEndDate: {
                  $lte: moment(customFilters.expEndDate).endOf('day').valueOf(),
                },
              },
            ],
          });
        }
        if (customFilters.startDate && customFilters.endDate) {
          condition.$and.push({
            createdAt: {
              $gt: moment(customFilters.startDate).startOf('day'),
              $lte: moment(customFilters.endDate).endOf('day'),
            },
          });
        }
      }
      if (query.search) {
        const search = JSON.parse(query.search);
        // condition.$and = [];
        const orCond = { $or: [] };
        for (const key in search) {
          if (search.hasOwnProperty(key)) {
            const obj = {};
            obj[key] = { $regex: new RegExp(search[key], 'i') };
            orCond.$or.push(obj);
          }
        }
        condition.$and.push(orCond);
      }

      if (query.sort) {
        sort = JSON.parse(query.sort);
      }
    } catch (err) {
      this.logger.error(err);

      throw new CustomError(
        HttpStatus.BAD_REQUEST,
        ` [filters or customFilters] ${CustomMessages.INVALID_JSON}`,
      );
    }
    // condition.$and.push({ assignee: { $ne: null } });
    condition.$and.push({ status: 'todo' });
    condition.$and.push({
      $or: this.inboxAccessOrConditions(user),
    });
    const count = await this.userTaskRepositoryImpl.count(condition);
    const data = await this.userTaskRepositoryImpl.find(
      condition,
      {},
      query.page,
      query.size,
      sort || { $natural: -1 },
      [
        {
          path: 'processInstanceId',
          select: props?.map((p) => `parameters.${p}`).join(' ') || '_id',
        },
        referredByPopulate,
      ],
    );
    return new CustomResponse(HttpStatus.OK, CustomMessages.SUCCESS, {
      count,
      data,
    });
  }

  async getTaskById(user: ActiveUserData, taskId: string, props: string[]) {
    const condition = { $and: [] };
    condition.$and.push({
      $or: this.assignedAccessOrConditions(user),
    });
    condition.$and.push({ taskId });
    let data = await this.userTaskRepositoryImpl.findOne(condition, null, [
      {
        path: 'processInstanceId',
        select:
          props
            ?.map((p) => `parameters.${p}`)
            .concat('version')
            .concat('contractNo', 'contractId')
            .concat('feasibilityProcessInstanceId')
            .join(' ') || '_id version contractNo contractId feasibilityProcessInstanceId',
      },
      {
        path: 'referredBy',
        select: '_id name lastname username branchId',
      },
    ]);
    if (
      data?.assignee != null &&
      data.assignee.toString() === user.id &&
      data.readAt === null
    ) {
      await this.userTaskRepositoryImpl.updateById(data.id, {
        readAt: new Date(),
      });
    }
    if (data?.status == 'done') {
      const instance = await this.processInstanceRepositoryImpl.findById(
        data.processInstanceId['_id'],
      );
      const stage = instance.stages[instance._stageIndexJSON[data.key]];
      data = {
        ...data.toJSON(),
        parameters: stage.parameters,
      } as any;
    }
    return data;
  }

  async findAllUserAssignedDoneTasks(
    user: ActiveUserData,
    query: GetMyTasksQueryDto,
  ): Promise<CustomResponse | CustomError> {
    const referredByPopulate = {
      path: 'referredBy',
      select: '_id name lastname username branchId',
    };
    const condition = { $and: [] };
    let customFilters = null;
    let filters = null;
    let sort = null;

    try {
      if (query.filters) {
        filters = JSON.parse(query.filters);
        condition.$and.push(filters);
      }

      if (query.customFilters) {
        customFilters = JSON.parse(query.customFilters);
        switch (customFilters['filterBy']) {
          case 'overdue':
            condition.$and.push({
              $and: [
                { expEndDate: { $ne: -1 } },
                { expEndDate: { $lt: Date.now() } },
              ],
            });
            break;
          case 'today':
            condition.$and.push({
              $and: [
                { expEndDate: { $gt: moment().startOf('day').valueOf() } },
                { expEndDate: { $lte: moment().endOf('day').valueOf() } },
              ],
            });
            break;
          case 'upcoming':
            condition.$and.push({
              $or: [
                { expEndDate: { $gt: moment().endOf('day').valueOf() } },
                { expEndDate: -1 },
              ],
            });
            break;
        }
        if (customFilters.expEndDate) {
          condition.$and.push({
            $and: [
              {
                expEndDate: {
                  $gt: moment(customFilters.expEndDate)
                    .startOf('day')
                    .valueOf(),
                },
              },
              {
                expEndDate: {
                  $lte: moment(customFilters.expEndDate).endOf('day').valueOf(),
                },
              },
            ],
          });
        }
        if (customFilters.startDate && customFilters.endDate) {
          condition.$and.push({
            createdAt: {
              $gt: moment(customFilters.startDate).startOf('day'),
              $lte: moment(customFilters.endDate).endOf('day'),
            },
          });
        }
      }
      if (query.search) {
        const search = JSON.parse(query.search);
        // condition.$and = [];
        const orCond = { $or: [] };
        for (const key in search) {
          if (search.hasOwnProperty(key)) {
            const obj = {};
            obj[key] = { $regex: new RegExp(search[key], 'i') };
            orCond.$or.push(obj);
          }
        }
        condition.$and.push(orCond);
      }

      if (query.sort) {
        sort = JSON.parse(query.sort);
      }
    } catch (err) {
      this.logger.error(err);

      throw new CustomError(
        HttpStatus.BAD_REQUEST,
        ` [filters or customFilters] ${CustomMessages.INVALID_JSON}`,
      );
    }
    condition.$and.push({ assignee: { $ne: null } });
    condition.$and.push({ status: 'done' });
    condition.$and.push({
      $or: this.assignedAccessOrConditions(user),
    });
    const count = await this.userTaskRepositoryImpl.count(condition);
    const data = await this.userTaskRepositoryImpl.find(
      condition,
      {},
      query.page,
      query.size,
      sort || { $natural: -1 },
      referredByPopulate,
    );
    return new CustomResponse(HttpStatus.OK, CustomMessages.SUCCESS, {
      count,
      data,
    });
  }

  async findAllUserCandidateTasks(
    user: ActiveUserData,
    query: GetMyTasksQueryDto,
  ): Promise<CustomResponse | CustomError> {
    const referredByPopulate = {
      path: 'referredBy',
      select: '_id name lastname username branchId',
    };
    const condition = { $and: [] };
    let customFilters = null;
    let filters = null;
    let sort = null;

    try {
      if (query.filters) {
        filters = JSON.parse(query.filters);
        condition.$and.push(filters);
      }

      if (query.customFilters) {
        customFilters = JSON.parse(query.customFilters);
        switch (customFilters['filterBy']) {
          case 'overdue':
            condition.$and.push({
              $and: [
                { expEndDate: { $ne: -1 } },
                { expEndDate: { $lt: Date.now() } },
              ],
            });
            break;
          case 'today':
            condition.$and.push({
              $and: [
                { expEndDate: { $gt: moment().startOf('day').valueOf() } },
                { expEndDate: { $lte: moment().endOf('day').valueOf() } },
              ],
            });
            break;
          case 'upcoming':
            condition.$and.push({
              $or: [
                { expEndDate: { $gt: moment().endOf('day').valueOf() } },
                { expEndDate: -1 },
              ],
            });
            break;
        }
        if (customFilters.expEndDate) {
          condition.$and.push({
            $and: [
              {
                expEndDate: {
                  $gt: moment(customFilters.expEndDate)
                    .startOf('day')
                    .valueOf(),
                },
              },
              {
                expEndDate: {
                  $lte: moment(customFilters.expEndDate).endOf('day').valueOf(),
                },
              },
            ],
          });
        }
        if (customFilters.startDate && customFilters.endDate) {
          condition.$and.push({
            createdAt: {
              $gt: moment(customFilters.startDate).startOf('day'),
              $lte: moment(customFilters.endDate).endOf('day'),
            },
          });
        }
      }
      if (query.search) {
        const search = JSON.parse(query.search);
        // condition.$and = [];
        const orCond = { $or: [] };
        for (const key in search) {
          if (search.hasOwnProperty(key)) {
            const obj = {};
            obj[key] = { $regex: new RegExp(search[key], 'i') };
            orCond.$or.push(obj);
          }
        }
        condition.$and.push(orCond);
      }

      if (query.sort) {
        sort = JSON.parse(query.sort);
      }
    } catch (err) {
      this.logger.error(err);

      throw new CustomError(
        HttpStatus.BAD_REQUEST,
        ` [filters or customFilters] ${CustomMessages.INVALID_JSON}`,
      );
    }
    condition.$and.push({ assignee: null });
    condition.$and.push({ status: 'todo' });
    condition.$and.push({ $or: this.candidateConditions(user) });
    const count = await this.userTaskRepositoryImpl.count(condition);
    const data = await this.userTaskRepositoryImpl.find(
      condition,
      {},
      query.page,
      query.size,
      sort || { $natural: -1 },
      referredByPopulate,
    );
    return new CustomResponse(HttpStatus.OK, CustomMessages.SUCCESS, {
      count,
      data,
    });
  }

  /**
   * Find all the tasks
   * @param headers {object} - Defined request headers
   * @param query {object} - Defined query params
   * @returns {Promise} - CustomError or CustomResponse, e.g. {statusCode: 400, message: "", error: {}}/{statusCode: 200, message: "", result: {}}
   */
  async findTasks(
    user: ActiveUserData,
    query: GetTasksQueryDto,
  ): Promise<CustomResponse | CustomError> {
    const referredByPopulate = {
      path: 'referredBy',
      select: '_id name lastname username branchId',
    };
    let condition: any = { $and: [] };
    let customFilters = null;
    let sort = null;
    let filters = null;

    try {
      if (query.filters) {
        filters = JSON.parse(query.filters);
        condition.$and.push(filters);
      }

      if (query.customFilters) {
        customFilters = JSON.parse(query.customFilters);
        switch (customFilters['filterBy']) {
          case 'overdue':
            condition.$and.push({
              $and: [
                { expEndDate: { $ne: -1 } },
                { expEndDate: { $lt: Date.now() } },
              ],
            });
            break;
          case 'today':
            condition.$and.push({
              $and: [
                { expEndDate: { $gt: moment().startOf('day').valueOf() } },
                { expEndDate: { $lte: moment().endOf('day').valueOf() } },
              ],
            });
            break;
          case 'upcoming':
            condition.$and.push({
              $or: [
                { expEndDate: { $gt: moment().endOf('day').valueOf() } },
                { expEndDate: -1 },
              ],
            });
            break;
        }
        if (customFilters.expEndDate) {
          condition.$and.push({
            $and: [
              {
                expEndDate: {
                  $gt: moment(customFilters.expEndDate)
                    .startOf('day')
                    .valueOf(),
                },
              },
              {
                expEndDate: {
                  $lte: moment(customFilters.expEndDate).endOf('day').valueOf(),
                },
              },
            ],
          });
        }
        if (customFilters.startDate && customFilters.endDate) {
          condition.$and.push({
            createdAt: {
              $gt: moment(customFilters.startDate).startOf('day'),
              $lte: moment(customFilters.endDate).endOf('day'),
            },
          });
        }
      }
      if (query.search) {
        const search = JSON.parse(query.search);
        // condition.$and = [];
        const orCond = { $or: [] };
        for (const key in search) {
          if (search.hasOwnProperty(key)) {
            const obj = {};
            obj[key] = { $regex: new RegExp(search[key], 'i') };
            orCond.$or.push(obj);
          }
        }
        condition.$and.push(orCond);
      }

      if (query.sort) {
        sort = JSON.parse(query.sort);
      }
    } catch (err) {
      this.logger.error(err);

      throw new CustomError(
        HttpStatus.BAD_REQUEST,
        ` [filters/customFilters/search] ${CustomMessages.INVALID_JSON}`,
      );
    }
    if (!condition.$and.length) {
      condition = {};
    }

    const count = await this.userTaskRepositoryImpl.count(condition);
    const data = await this.userTaskRepositoryImpl.find(
      condition,
      {},
      query.page,
      query.size,
      sort || { $natural: -1 },
      referredByPopulate,
    );

    return new CustomResponse(HttpStatus.OK, CustomMessages.SUCCESS, {
      count,
      data,
    });
  }

  /**
   *
   * @param headers {object} - Defined request headers
   * @param query {object} - Defined query params
   * @param myStats {boolean} if true, fetch the stats for logged in user
   * @returns {Promise} - CustomError or CustomResponse, e.g. {statusCode: 400, message: "", error: {}}/{statusCode: 200, message: "", result: {}}
   */
  async getTasksStats(
    user: ActiveUserData,
    query: GetProcessInstanceStatsQueryDto,
    myStats: boolean,
  ): Promise<CustomResponse | CustomError> {
    let condition: any = { $and: [] };
    let customFilters = null;
    let filters = null;

    try {
      if (query.filters) {
        filters = JSON.parse(query.filters);
        condition.$and.push(filters);
      }

      if (query.customFilters) {
        customFilters = JSON.parse(query.customFilters);
        switch (customFilters['filterBy']) {
          case 'overdue':
            condition.$and.push({
              $and: [
                { expEndDate: { $ne: -1 } },
                { expEndDate: { $lt: Date.now() } },
              ],
            });
            break;
          case 'today':
            condition.$and.push({
              $and: [
                { expEndDate: { $gt: moment().startOf('day').valueOf() } },
                { expEndDate: { $lte: moment().endOf('day').valueOf() } },
              ],
            });
            break;
          case 'upcoming':
            condition.$and.push({
              $or: [
                { expEndDate: { $gt: moment().endOf('day').valueOf() } },
                { expEndDate: -1 },
              ],
            });
            break;
        }
        if (customFilters.expEndDate) {
          condition.$and.push({
            $and: [
              {
                expEndDate: {
                  $gt: moment(customFilters.expEndDate)
                    .startOf('day')
                    .valueOf(),
                },
              },
              {
                expEndDate: {
                  $lte: moment(customFilters.expEndDate).endOf('day').valueOf(),
                },
              },
            ],
          });
        }
        if (customFilters.startDate && customFilters.endDate) {
          condition.$and.push({
            createdAt: {
              $gte: moment(customFilters.startDate).startOf('day').toDate(),
              $lt: moment(customFilters.endDate).endOf('day').toDate(),
            },
          });
        }
      }
      if (query.search) {
        const search = JSON.parse(query.search);
        // condition.$and = [];
        const orCond = { $or: [] };
        for (const key in search) {
          if (search.hasOwnProperty(key)) {
            const obj = {};
            obj[key] = { $regex: new RegExp(search[key], 'i') };
            orCond.$or.push(obj);
          }
        }
        condition.$and.push(orCond);
      }
    } catch (err) {
      this.logger.error(err);

      throw new CustomError(
        HttpStatus.BAD_REQUEST,
        ` [filters/customFilters/search] ${CustomMessages.INVALID_JSON}`,
      );
    }
    if (myStats) {
      condition.$and.push({ assignee: { $ne: null } });
      condition.$and.push({
        $or: this.assignedAccessOrConditions(user),
      });
    }
    if (!condition.$and.length) {
      condition = {};
    }
    const pipeline = [
      {
        $match: condition,
      },
      {
        $group: {
          _id: null,
          todo: { $sum: { $cond: [{ $eq: ['$status', 'todo'] }, 1, 0] } },
          in_progress: {
            $sum: { $cond: [{ $eq: ['$status', 'in-progress'] }, 1, 0] },
          },
          done: { $sum: { $cond: [{ $eq: ['$status', 'done'] }, 1, 0] } },
          overdue: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $ne: ['$expEndDate', -1] },
                    { $lt: ['$expEndDate', Date.now()] },
                  ],
                },
                1,
                0,
              ],
            },
          },
          error: { $sum: { $cond: [{ $eq: ['$status', 'error'] }, 1, 0] } },
          all: { $sum: 1 },
        },
      },
    ];

    const stats = await this.userTaskRepositoryImpl.aggregate(pipeline);
    return new CustomResponse(HttpStatus.OK, CustomMessages.SUCCESS, stats[0]);
  }

  async findTodoTaskOfInstance(processInstanceId: string) {
    return this.userTaskRepositoryImpl.find(
      {
        processInstanceId,
        status: 'todo',
      },
      {
        processDefinitionId: 1,
        processDefinitionKey: 1,
        processDefinitionName: 1,
        processInstanceId: 1,
        caseNo: 1,
        taskId: 1,
        key: 1,
      },
    );
  }

  async findAllTasks(query: GetTasksQueryDto) {
    let condition: any = { $and: [] };
    let sort = null;
    let filters = null;

    try {
      if (query.filters) {
        filters = JSON.parse(query.filters);
        condition.$and.push(filters);
      }
      if (query.sort) {
        sort = JSON.parse(query.sort);
      }
    } catch (err) {
      this.logger.error(err);

      throw new CustomError(
        HttpStatus.BAD_REQUEST,
        ` [filters/customFilters/search] ${CustomMessages.INVALID_JSON}`,
      );
    }
    if (!condition.$and.length) {
      condition = {};
    }

    const count = await this.userTaskRepositoryImpl.count(condition);
    const data = await this.userTaskRepositoryImpl.find(
      condition,
      {},
      query.page,
      query.size,
      sort || { $natural: -1 },
    );

    return {
      count,
      data,
    };
  }

  // async findWithOutPagination() {
  //   return this.userTaskRepositoryImpl.findWithOutPagination();
  // }

  async count(where?: any): Promise<number> {
    return await this.userTaskRepositoryImpl.count(where);
  }

  async getUserFromSocket(client: Socket) {
    const token =
      client.handshake.auth.token || client.handshake.headers.authorization;

    const user = await this.authService.getUserFromToken(token);
    if (!user) {
      throw new WsException({
        status: 'failure',
        description: 'Invalid credentials.',
        statusCode: 401,
      });
    }
    return user;
  }

  async getTodoTaskCount(user: any): Promise<number> {
    try {
      const taskCount = await this.userTaskRepositoryImpl.count({
        $and: [
          { status: 'todo' },
          {
            $or: this.inboxAccessOrConditions(user),
          },
        ],
      });
      return taskCount;
    } catch (error) {
      this.logger.error(`Error getting taskCount count:`, error);
      return 0;
    }
  }
}
